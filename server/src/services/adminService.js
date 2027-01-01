const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { sendMail } = require('../config/mailer');
const {
  User,
  Otp,
  Component,
  ComponentRequest,
  Listing,
  Kit,
  Cart,
  Order,
  Rental,
  Payment,
  Review,
  Dispute,
  PlatformSettings,
  AdminAuditLog,
} = require('../models');
const { seedSettings, seedAdmin, seedDemoData } = require('../seeds/seedHelpers');
const ApiError = require('../utils/ApiError');
const { slugify } = require('./componentService');
const { calculateCommission, roundMoney } = require('./rentalMath');
const { releaseOrderStockAtomic } = require('./orderService');

async function logAdminAction(adminId, action, targetType, targetId, reason = '', metadata = {}) {
  return AdminAuditLog.create({
    adminId,
    action,
    targetType,
    targetId: String(targetId),
    reason,
    metadata,
  });
}

async function getPendingListings() {
  return Listing.find({ status: 'pending', deletedAt: null })
    .populate('sellerId', 'name email phone sellerStats')
    .populate('componentId')
    .sort({ createdAt: 1 })
    .lean();
}

async function moderateListing(adminId, listingId, { decision, reason = '' }) {
  const listing = await Listing.findOne({ _id: listingId, deletedAt: null });
  if (!listing) throw new ApiError(404, 'Listing not found.');

  if (decision === 'approve') {
    listing.status = 'approved';
    listing.rejectionReason = null;
  } else {
    if (!reason.trim()) {
      throw new ApiError(400, 'Please provide a rejection reason (REQ-44).');
    }
    listing.status = 'rejected';
    listing.rejectionReason = reason.trim();
  }
  await listing.save();

  await logAdminAction(
    adminId,
    decision === 'approve' ? 'listing_approve' : 'listing_reject',
    'Listing',
    listing._id,
    reason
  );

  const seller = await User.findById(listing.sellerId).select('email name');
  if (seller) {
    await sendMail({
      to: seller.email,
      subject: `Your listing "${listing.title}" was ${decision === 'approve' ? 'approved' : 'rejected'}`,
      text:
        decision === 'approve'
          ? `Hi ${seller.name}, your listing "${listing.title}" is now live in the CircuitSathi catalog.`
          : `Hi ${seller.name}, your listing "${listing.title}" was rejected. Reason: ${reason}`,
    });
  }
  return listing;
}

async function createComponent(adminId, data) {
  const slug = data.slug || slugify(data.name);
  const component = await Component.create({ ...data, slug });
  await logAdminAction(adminId, 'component_create', 'Component', component._id, `Created ${component.name}`);
  return component;
}

async function updateComponent(adminId, componentId, data) {
  const component = await Component.findByIdAndUpdate(
    componentId,
    { $set: data },
    { new: true, runValidators: true }
  );
  if (!component) throw new ApiError(404, 'Component not found.');
  await logAdminAction(adminId, 'component_update', 'Component', component._id, `Updated ${component.name}`);
  return component;
}

async function deleteComponent(adminId, componentId) {
  const component = await Component.findByIdAndUpdate(componentId, { $set: { isActive: false } }, { new: true });
  if (!component) throw new ApiError(404, 'Component not found.');
  await logAdminAction(adminId, 'component_deactivate', 'Component', component._id, `Deactivated ${component.name}`);
  return component;
}

async function getComponentRequests() {
  return ComponentRequest.find()
    .populate('requestedBy', 'name email')
    .populate('resolvedComponentId', 'name slug')
    .sort({ status: 1, createdAt: -1 })
    .lean();
}

async function moderateComponentRequest(adminId, requestId, { decision, adminNote = '', componentData }) {
  const reqDoc = await ComponentRequest.findById(requestId);
  if (!reqDoc) throw new ApiError(404, 'Component request not found.');

  let createdComponent = null;
  if (decision === 'approve') {
    if (componentData) {
      createdComponent = await createComponent(adminId, componentData);
      reqDoc.resolvedComponentId = createdComponent._id;
    }
    reqDoc.status = 'approved';
  } else {
    reqDoc.status = 'rejected';
  }
  reqDoc.adminNote = adminNote;
  await reqDoc.save();

  await logAdminAction(
    adminId,
    `component_request_${decision}`,
    'ComponentRequest',
    reqDoc._id,
    adminNote,
    { resolvedComponentId: createdComponent?._id || null }
  );
  return { request: reqDoc, component: createdComponent };
}

async function listUsers(query = {}) {
  const filter = { deletedAt: null };
  if (query.q) {
    const escaped = String(query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: new RegExp(escaped, 'i') }, { email: new RegExp(escaped, 'i') }];
  }
  return User.find(filter).sort({ createdAt: -1 }).lean();
}

async function setUserSuspension(adminId, targetUserId, { suspended, reason = '' }) {
  if (String(adminId) === String(targetUserId)) {
    throw new ApiError(400, 'Admins cannot suspend their own account.');
  }
  const user = await User.findById(targetUserId);
  if (!user) throw new ApiError(404, 'User not found.');

  user.isSuspended = suspended;
  user.suspensionReason = suspended ? reason || 'Policy violation' : null;
  if (suspended) {
    // Immediately revoke all existing JWT sessions (REQ-46)
    user.tokenVersion += 1;
    user.refreshTokenHash = null;
  }
  await user.save();

  await logAdminAction(
    adminId,
    suspended ? 'user_suspend' : 'user_unsuspend',
    'User',
    user._id,
    reason
  );
  return user.toJSON();
}

async function listAllDisputes(query = {}) {
  const filter = { deletedAt: null };
  if (query.status) filter.status = query.status;
  return Dispute.find(filter)
    .populate('orderId')
    .populate('raisedBy', 'name email')
    .populate('againstUserId', 'name email')
    .sort({ createdAt: -1 })
    .lean();
}

async function resolveDispute(adminId, disputeId, payload) {
  const { outcome, refundAmount = 0, depositDeduction = 0, suspendUser = false, adminNote } = payload;
  const dispute = await Dispute.findOne({ _id: disputeId, deletedAt: null });
  if (!dispute) throw new ApiError(404, 'Dispute not found.');
  if (dispute.status === 'resolved') {
    throw new ApiError(409, 'This dispute has already been resolved.');
  }

  const order = await Order.findById(dispute.orderId);
  if (!order) throw new ApiError(404, 'Associated order not found.');

  const safeRefund = Math.min(order.grandTotal, Math.max(0, Number(refundAmount || 0)));
  const safeDeduction = Math.min(order.depositTotal, Math.max(0, Number(depositDeduction || 0)));

  if (outcome === 'full_refund') {
    // Terminal state 'refunded': 0 commission (REQ-61)
    order.status = 'refunded';
    order.settlementStatus = 'refunded';
    order.commissionAmount = 0;
    order.sellerPayable = 0;
    order.refundAmount = order.grandTotal;
    await releaseOrderStockAtomic(order);
  } else if (outcome === 'partial_refund') {
    const netSubtotal = Math.max(0, order.subtotal - safeRefund);
    const comm = calculateCommission(netSubtotal, order.commissionRateSnapshot);
    order.status = 'completed';
    order.settlementStatus = 'released';
    order.commissionAmount = comm.commissionAmount;
    order.sellerPayable = comm.sellerPayable;
    order.refundAmount = safeRefund;
    order.completedAt = new Date();
  } else if (outcome === 'forfeit_deposit') {
    const comm = calculateCommission(order.subtotal, order.commissionRateSnapshot);
    order.status = 'completed';
    order.settlementStatus = 'released';
    order.commissionAmount = comm.commissionAmount;
    order.sellerPayable = roundMoney(comm.sellerPayable + safeDeduction);
    order.refundAmount = roundMoney(Math.max(0, order.depositTotal - safeDeduction));
    order.completedAt = new Date();
  } else {
    // release_to_seller
    const comm = calculateCommission(order.subtotal, order.commissionRateSnapshot);
    order.status = 'completed';
    order.settlementStatus = 'released';
    order.commissionAmount = comm.commissionAmount;
    order.sellerPayable = comm.sellerPayable;
    order.refundAmount = 0;
    order.completedAt = new Date();
  }
  await order.save();

  // Update rental settlement records
  const rentals = await Rental.find({ orderId: order._id, deletedAt: null });
  for (const r of rentals) {
    r.status = outcome === 'full_refund' ? 'cancelled' : 'completed';
    if (outcome === 'forfeit_deposit') {
      const ded = Math.min(r.depositAmount, safeDeduction);
      r.deductionAmount = ded;
      r.depositRefundedAmount = roundMoney(r.depositAmount - ded);
    } else if (outcome === 'full_refund') {
      r.depositRefundedAmount = r.depositAmount;
    }
    await r.save();
  }

  // Record simulated refund on Payment
  if (order.refundAmount > 0) {
    const payment = await Payment.findOne({ checkoutGroupId: order.checkoutGroupId, deletedAt: null });
    if (payment) {
      payment.refundAmount = Math.min(payment.amount, Number(payment.refundAmount || 0) + order.refundAmount);
      payment.status = payment.refundAmount >= payment.amount ? 'refunded' : 'partially_refunded';
      payment.refundedAt = new Date();
      await payment.save();
    }
  }

  if (suspendUser) {
    await setUserSuspension(adminId, dispute.againstUserId, {
      suspended: true,
      reason: `Dispute ${dispute._id} resolution: ${adminNote}`,
    });
  }

  dispute.status = 'resolved';
  dispute.resolution = {
    outcome,
    refundAmount: order.refundAmount,
    depositDeduction: safeDeduction,
    suspendUser,
    adminNote,
    resolvedBy: adminId,
    resolvedAt: new Date(),
  };
  await dispute.save();

  await logAdminAction(adminId, 'dispute_resolve', 'Dispute', dispute._id, adminNote, {
    outcome,
    orderId: order._id,
    orderStatus: order.status,
    commissionAmount: order.commissionAmount,
  });

  // REQ-43: Notify both parties
  const [raiser, against] = await Promise.all([
    User.findById(dispute.raisedBy).select('email name'),
    User.findById(dispute.againstUserId).select('email name'),
  ]);
  for (const party of [raiser, against]) {
    if (!party) continue;
    await sendMail({
      to: party.email,
      subject: `Dispute resolved for Order ${order.orderNumber}`,
      text: `Hi ${party.name}, the Admin has resolved the dispute on order ${order.orderNumber} with outcome "${outcome}". Note: ${adminNote}`,
    });
  }

  return { dispute, order };
}

async function getSettings() {
  return PlatformSettings.getSettings();
}

async function updateSettings(adminId, updates) {
  const settings = await PlatformSettings.getSettings();
  Object.assign(settings, updates, { updatedBy: adminId });
  await settings.save();
  await logAdminAction(adminId, 'settings_update', 'PlatformSettings', settings._id, 'Updated platform settings', updates);
  return settings;
}

async function getReportsSummary() {
  const [
    salesAgg,
    rentalsAgg,
    pendingListings,
    openDisputes,
    overdueRentals,
    totalUsers,
    popularAgg,
  ] = await Promise.all([
    Order.aggregate([
      { $match: { orderType: 'sale', status: 'completed', deletedAt: null } },
      { $group: { _id: null, count: { $sum: 1 }, gmv: { $sum: '$subtotal' }, commission: { $sum: '$commissionAmount' } } },
    ]),
    Order.aggregate([
      { $match: { orderType: 'rental', status: 'completed', deletedAt: null } },
      { $group: { _id: null, count: { $sum: 1 }, gmv: { $sum: '$subtotal' }, commission: { $sum: '$commissionAmount' } } },
    ]),
    Listing.countDocuments({ status: 'pending', deletedAt: null }),
    Dispute.countDocuments({ status: { $in: ['open', 'under_review'] }, deletedAt: null }),
    Rental.countDocuments({ status: 'active', dueDate: { $lt: new Date() }, deletedAt: null }),
    User.countDocuments({ deletedAt: null }),
    Order.aggregate([
      { $match: { status: { $in: ['paid_held', 'accepted', 'out_for_delivery', 'handed_over', 'rented', 'returned', 'completed'] }, deletedAt: null } },
      { $unwind: '$items' },
      { $group: { _id: '$items.componentId', unitsSoldOrRented: { $sum: '$items.quantity' }, titleSample: { $first: '$items.titleSnapshot' } } },
      { $sort: { unitsSoldOrRented: -1 } },
      { $limit: 5 },
    ]),
  ]);

  const sales = salesAgg[0] || { count: 0, gmv: 0, commission: 0 };
  const rentals = rentalsAgg[0] || { count: 0, gmv: 0, commission: 0 };

  return {
    sales: { count: sales.count, gmv: sales.gmv, commission: sales.commission },
    rentals: { count: rentals.count, gmv: rentals.gmv, commission: rentals.commission },
    totalCommissionEarned: roundMoney(sales.commission + rentals.commission),
    totalGmv: roundMoney(sales.gmv + rentals.gmv),
    pendingListings,
    openDisputes,
    overdueRentals,
    totalUsers,
    popularComponents: popularAgg,
  };
}

async function getAuditLogs(limit = 100) {
  return AdminAuditLog.find()
    .populate('adminId', 'name email')
    .sort({ createdAt: -1 })
    .limit(Math.min(500, Number(limit || 100)))
    .lean();
}

async function resetDemoState(adminId = null) {
  if (env.isProd && !env.allowDemoReset) {
    throw new ApiError(403, 'Demo reset is disabled in production.');
  }

  let preservedAdminId = adminId;
  if (!preservedAdminId) {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@circuitsathi.edu.np';
    const existingAdmin = await User.findOne({ email: adminEmail }).select('_id');
    preservedAdminId = existingAdmin?._id || null;
  }

  await Promise.all([
    Otp.deleteMany({}),
    ComponentRequest.deleteMany({}),
    Listing.deleteMany({}),
    Kit.deleteMany({}),
    Cart.deleteMany({}),
    Order.deleteMany({}),
    Rental.deleteMany({}),
    Payment.deleteMany({}),
    Review.deleteMany({}),
    Dispute.deleteMany({}),
    AdminAuditLog.deleteMany({}),
    PlatformSettings.deleteMany({}),
    Component.deleteMany({}),
  ]);

  // Preserve the default admin account (if present) so active admin sessions stay valid
  if (preservedAdminId) {
    await User.deleteMany({ _id: { $ne: preservedAdminId } });
    await User.findByIdAndUpdate(preservedAdminId, {
      $set: {
        isSuspended: false,
        suspensionReason: null,
        failedLoginAttempts: 0,
        lockUntil: null,
        sellerStats: { avgRating: 0, reviewCount: 0, completedOrders: 0 },
      },
    });
  } else {
    await User.deleteMany({});
  }

  // Clean up stray uploaded test files (preserve .gitkeep)
  try {
    if (fs.existsSync(env.uploadsDir)) {
      for (const entry of fs.readdirSync(env.uploadsDir)) {
        if (entry === '.gitkeep') continue;
        fs.rmSync(path.join(env.uploadsDir, entry), { recursive: true, force: true });
      }
    }
  } catch {
    // Do not fail demo reset on filesystem cleanup issues
  }

  await seedSettings();
  const admin = await seedAdmin();
  const { aarav, sita, kiran } = await seedDemoData();

  await logAdminAction(admin._id, 'demo_reset', 'System', 'circuitsathi', 'Reset database to original demo state');

  const [users, components, listings, approvedListings, pendingListings, kits] = await Promise.all([
    User.countDocuments({ deletedAt: null }),
    Component.countDocuments({}),
    Listing.countDocuments({ deletedAt: null }),
    Listing.countDocuments({ status: 'approved', deletedAt: null }),
    Listing.countDocuments({ status: 'pending', deletedAt: null }),
    Kit.countDocuments({}),
  ]);

  return {
    resetAt: new Date().toISOString(),
    counts: { users, components, listings, approvedListings, pendingListings, kits },
    demoAccounts: {
      admin: admin.email,
      students: [aarav.email, sita.email, kiran.email],
    },
  };
}

module.exports = {
  logAdminAction,
  getPendingListings,
  moderateListing,
  createComponent,
  updateComponent,
  deleteComponent,
  getComponentRequests,
  moderateComponentRequest,
  listUsers,
  setUserSuspension,
  listAllDisputes,
  resolveDispute,
  getSettings,
  updateSettings,
  getReportsSummary,
  getAuditLogs,
  resetDemoState,
};
