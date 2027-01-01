const { Rental, Order, Dispute, PlatformSettings, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { calculateLateFee, calculateCommission, roundMoney } = require('./rentalMath');

async function listRentals(userId, { role = 'borrower' } = {}) {
  const filter = { deletedAt: null };
  if (role === 'lender') filter.lenderId = userId;
  else filter.borrowerId = userId;

  return Rental.find(filter)
    .populate('listingId', 'title photos condition dailyRate deposit')
    .populate('orderId', 'orderNumber status settlementStatus subtotal depositTotal')
    .populate('borrowerId', 'name email phone')
    .populate('lenderId', 'name email phone')
    .sort({ createdAt: -1 })
    .lean();
}

async function getRentalById(rentalId, user) {
  const rental = await Rental.findOne({ _id: rentalId, deletedAt: null })
    .populate('listingId', 'title photos condition dailyRate deposit')
    .populate('orderId')
    .populate('borrowerId', 'name email phone')
    .populate('lenderId', 'name email phone')
    .lean();
  if (!rental) throw new ApiError(404, 'Rental not found.');

  const isBorrower = String(rental.borrowerId._id) === String(user._id);
  const isLender = String(rental.lenderId._id) === String(user._id);
  if (!isBorrower && !isLender && user.role !== 'admin') {
    throw new ApiError(403, 'You do not have access to this rental.');
  }
  return rental;
}

async function submitReturn(rentalId, borrowerId, { notes = '', photos = [] }) {
  const rental = await Rental.findOne({ _id: rentalId, borrowerId, deletedAt: null });
  if (!rental) throw new ApiError(404, 'Rental not found.');
  if (rental.status !== 'active') {
    throw new ApiError(409, 'Only active rentals can be marked as returned.');
  }

  const now = new Date();
  rental.status = 'return_submitted';
  rental.returnedAt = now;
  rental.returnInspection = {
    ...(rental.returnInspection?.toObject ? rental.returnInspection.toObject() : rental.returnInspection),
    submittedAt: now,
    borrowerNotes: notes,
    borrowerPhotos: photos,
  };
  await rental.save();

  // Check if all rentals on this order have been returned
  const order = await Order.findById(rental.orderId);
  if (order && order.status === 'rented') {
    const remainingActive = await Rental.exists({
      orderId: order._id,
      status: { $in: ['reserved', 'active'] },
      deletedAt: null,
    });
    if (!remainingActive) {
      order.status = 'returned';
      order.trackingHistory.push({
        status: 'returned',
        label: 'Return Submitted',
        note: notes || 'Borrower submitted item return for inspection.',
        actorRole: 'buyer',
        at: now,
      });
      await order.save();
    }
  }

  return rental;
}

/**
 * Lender inspects returned item (REQ-33, REQ-34, REQ-61).
 * - If passed: computes late fee (1.5x dailyRate/day capped at 100% deposit),
 *   refunds remaining deposit, releases commission-adjusted rental fee when all rentals done.
 * - If damaged: creates a Dispute automatically and freezes settlement.
 */
async function inspectReturn(rentalId, lenderId, { passed, notes = '', photos = [], damageDescription }) {
  const rental = await Rental.findOne({ _id: rentalId, lenderId, deletedAt: null });
  if (!rental) throw new ApiError(404, 'Rental not found.');
  if (rental.status !== 'return_submitted') {
    throw new ApiError(409, 'Borrower must submit return before lender inspection.');
  }

  const settings = await PlatformSettings.getSettings();
  const order = await Order.findById(rental.orderId);
  if (!order) throw new ApiError(404, 'Associated order not found.');

  const lateInfo = calculateLateFee({
    dueDate: rental.dueDate,
    returnedAt: rental.returnedAt || new Date(),
    dailyRate: rental.dailyRate,
    quantity: rental.quantity,
    depositAmount: rental.depositAmount,
    lateFeeMultiplier: settings.lateFeeMultiplier,
    maxLateFeePercentOfDeposit: settings.maxLateFeePercentOfDeposit,
  });

  rental.lateFeeAmount = lateInfo.lateFeeAmount;
  rental.returnInspection = {
    ...(rental.returnInspection?.toObject ? rental.returnInspection.toObject() : rental.returnInspection),
    inspectedAt: new Date(),
    lenderNotes: notes,
    lenderPhotos: photos,
    passed,
  };

  if (!passed) {
    rental.status = 'disputed';
    await rental.save();

    order.status = 'disputed';
    order.settlementStatus = 'frozen';
    await order.save();

    const dispute = await Dispute.create({
      orderId: order._id,
      raisedBy: lenderId,
      againstUserId: rental.borrowerId,
      reason: 'damaged',
      description: damageDescription || notes || 'Lender reported damage during return inspection.',
      evidencePhotos: photos,
      status: 'open',
    });

    return { rental, lateFee: lateInfo, dispute };
  }

  rental.deductionAmount = lateInfo.lateFeeAmount;
  rental.depositRefundedAmount = roundMoney(Math.max(0, rental.depositAmount - lateInfo.lateFeeAmount));
  rental.status = 'completed';
  await rental.save();

  // If all rentals for this order are completed, finalize the order ledger
  const openRentals = await Rental.exists({
    orderId: order._id,
    status: { $nin: ['completed', 'cancelled'] },
    deletedAt: null,
  });
  if (!openRentals && order.status !== 'completed') {
    const comm = calculateCommission(order.subtotal, order.commissionRateSnapshot);
    order.status = 'completed';
    order.settlementStatus = 'released';
    order.commissionAmount = comm.commissionAmount;
    order.sellerPayable = comm.sellerPayable; // REQ-61: commission never on deposit
    order.completedAt = new Date();
    await order.save();

    await User.findByIdAndUpdate(order.sellerId, {
      $inc: { 'sellerStats.completedOrders': 1 },
    });
  }

  return { rental, lateFee: lateInfo, order };
}

module.exports = {
  listRentals,
  getRentalById,
  submitReturn,
  inspectReturn,
};
