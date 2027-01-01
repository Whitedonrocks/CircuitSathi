const { Dispute, Order, Rental, PlatformSettings } = require('../models');
const ApiError = require('../utils/ApiError');
const { MS_PER_DAY } = require('./rentalMath');

async function createDispute(userId, { orderId, reason, description, evidencePhotos = [] }) {
  const order = await Order.findOne({ _id: orderId, deletedAt: null });
  if (!order) throw new ApiError(404, 'Order not found.');

  const isBuyer = String(order.buyerId) === String(userId);
  const isSeller = String(order.sellerId) === String(userId);
  if (!isBuyer && !isSeller) {
    throw new ApiError(403, 'Only the buyer or seller can raise a dispute on this order.');
  }

  const existingOpen = await Dispute.findOne({
    orderId: order._id,
    status: { $in: ['open', 'under_review'] },
    deletedAt: null,
  });
  if (existingOpen) {
    throw new ApiError(409, 'An active dispute already exists for this order.');
  }

  const settings = await PlatformSettings.getSettings();

  if (reason === 'unreturned_lost') {
    if (!isSeller) {
      throw new ApiError(403, 'Only the lender can escalate an unreturned rental as lost.');
    }
    const rental = await Rental.findOne({ orderId: order._id, deletedAt: null });
    if (!rental) {
      throw new ApiError(400, 'No rental associated with this order.');
    }
    const overdueDays = (Date.now() - new Date(rental.dueDate).getTime()) / MS_PER_DAY;
    if (overdueDays < settings.lostItemGraceDays) {
      throw new ApiError(
        400,
        `Lost-item escalation is available after ${settings.lostItemGraceDays} overdue day(s).`
      );
    }
  } else {
    const allowedStates = ['paid_held', 'accepted', 'out_for_delivery', 'handed_over', 'rented', 'returned'];
    if (!allowedStates.includes(order.status)) {
      throw new ApiError(409, `Cannot open dispute when order is "${order.status}".`);
    }
    if (order.status === 'handed_over' && order.handover?.sellerConfirmedAt) {
      const daysSinceHandover = (Date.now() - new Date(order.handover.sellerConfirmedAt).getTime()) / MS_PER_DAY;
      if (daysSinceHandover > settings.disputeWindowDays) {
        throw new ApiError(
          400,
          `The ${settings.disputeWindowDays}-day dispute window has closed.`
        );
      }
    }
  }

  const againstUserId = isBuyer ? order.sellerId : order.buyerId;
  const dispute = await Dispute.create({
    orderId: order._id,
    raisedBy: userId,
    againstUserId,
    reason,
    description,
    evidencePhotos,
    status: 'open',
  });

  // REQ-42: Immediately freeze settlement
  order.status = 'disputed';
  order.settlementStatus = 'frozen';
  order.trackingHistory.push({
    status: 'disputed',
    label: 'Dispute Opened',
    note: reason,
    actorRole: isBuyer ? 'buyer' : 'seller',
    at: new Date(),
  });
  await order.save();

  await Rental.updateMany(
    { orderId: order._id, status: { $in: ['active', 'return_submitted'] } },
    { $set: { status: 'disputed' } }
  );

  return dispute;
}

async function listMyDisputes(userId) {
  return Dispute.find({
    deletedAt: null,
    $or: [{ raisedBy: userId }, { againstUserId: userId }],
  })
    .populate('orderId', 'orderNumber status settlementStatus grandTotal orderType')
    .populate('raisedBy', 'name email')
    .populate('againstUserId', 'name email')
    .sort({ createdAt: -1 })
    .lean();
}

async function getDisputeById(disputeId, user) {
  const dispute = await Dispute.findOne({ _id: disputeId, deletedAt: null })
    .populate('orderId')
    .populate('raisedBy', 'name email')
    .populate('againstUserId', 'name email')
    .populate('resolution.resolvedBy', 'name email')
    .lean();
  if (!dispute) throw new ApiError(404, 'Dispute not found.');

  const isParty =
    String(dispute.raisedBy._id) === String(user._id) ||
    String(dispute.againstUserId._id) === String(user._id);
  if (!isParty && user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden.');
  }
  return dispute;
}

module.exports = {
  createDispute,
  listMyDisputes,
  getDisputeById,
};
