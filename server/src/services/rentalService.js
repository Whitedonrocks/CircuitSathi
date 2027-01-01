const { sendMail } = require('../config/mailer');
const { Rental, Order, Listing, Dispute, PlatformSettings, User } = require('../models');
const ApiError = require('../utils/ApiError');
const {
  calculateLateFee,
  calculateCommission,
  roundMoney,
  startOfUtcDay,
  MS_PER_DAY,
} = require('./rentalMath');
const { getOverlappingBookedQty, getPeakFutureBookedQty } = require('./rentalAvailability');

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

async function submitReturn(
  rentalId,
  borrowerId,
  { notes = '', photos = [], returnMethod = 'in_person', returnCarrier = '', returnTrackingNote = '' }
) {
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
    returnMethod: returnMethod || 'in_person',
    returnCarrier: returnCarrier || '',
    returnTrackingNote: returnTrackingNote || '',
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
        note: [
          returnMethod === 'courier' ? 'Via Courier' : 'In-Person Return',
          returnCarrier,
          returnTrackingNote,
          notes,
        ]
          .filter(Boolean)
          .join(' · ') || 'Borrower submitted item return for inspection.',
        actorRole: 'buyer',
        at: now,
      });
      await order.save();
    }
  }

  const lender = await User.findById(rental.lenderId).select('email name');
  if (lender && order) {
    await sendMail({
      to: lender.email,
      subject: `Rental Return Submitted — Order ${order.orderNumber}`,
      text: `Hi ${lender.name}, the borrower has submitted a return (${returnMethod === 'courier' ? 'courier parcel' : 'in-person'}) for order ${order.orderNumber}. Please inspect the item and confirm receipt in CircuitSathi.`,
    });
  }

  return rental;
}

async function extendRental(rentalId, borrowerId, { newDueDate, paymentMethod = 'cod' }) {
  const rental = await Rental.findOne({ _id: rentalId, borrowerId, deletedAt: null });
  if (!rental) throw new ApiError(404, 'Rental not found.');
  if (rental.status !== 'active') {
    throw new ApiError(409, 'Only active rentals can be extended.');
  }

  const [listing, order] = await Promise.all([
    Listing.findById(rental.listingId),
    Order.findById(rental.orderId),
  ]);
  if (!listing || !order) throw new ApiError(404, 'Associated listing or order not found.');

  const oldEnd = startOfUtcDay(rental.dueDate);
  const newEnd = startOfUtcDay(newDueDate);
  if (Number.isNaN(newEnd.getTime()) || newEnd <= oldEnd) {
    throw new ApiError(400, 'New return date must be after the current due date.');
  }

  const extraDays = Math.round((newEnd - oldEnd) / MS_PER_DAY);
  const totalDays = Math.round((newEnd - startOfUtcDay(rental.startDate)) / MS_PER_DAY);
  if (listing.maxRentalDays && totalDays > listing.maxRentalDays) {
    throw new ApiError(400, `Cannot extend beyond max rental limit of ${listing.maxRentalDays} days.`);
  }

  const overlap = await getOverlappingBookedQty(listing._id, oldEnd, newEnd, null, rental._id);
  if (overlap + rental.quantity > listing.availableQuantity) {
    throw new ApiError(409, 'Cannot extend: requested dates overlap with another student’s booking.');
  }

  const now = new Date();
  const additionalFee = roundMoney(extraDays * rental.dailyRate * rental.quantity);

  rental.extensions.push({
    previousDueDate: oldEnd,
    newDueDate: newEnd,
    extraDays,
    additionalFee,
    paymentMethod,
    extendedAt: now,
  });
  rental.dueDate = newEnd;
  rental.reminderSentAt = null;
  await rental.save();

  if (!order.rentalEndDate || newEnd > order.rentalEndDate) {
    order.rentalEndDate = newEnd;
  }
  order.subtotal = roundMoney(order.subtotal + additionalFee);
  order.grandTotal = roundMoney(order.grandTotal + additionalFee);
  const comm = calculateCommission(order.subtotal, order.commissionRateSnapshot);
  order.commissionAmount = comm.commissionAmount;
  order.sellerPayable = comm.sellerPayable;
  order.trackingHistory.push({
    status: 'rented',
    label: `Rental Extended (+${extraDays}d)`,
    note: `New due date: ${newEnd.toISOString().slice(0, 10)} · Additional fee: NPR ${additionalFee} (${paymentMethod.toUpperCase()})`,
    actorRole: 'buyer',
    at: now,
  });
  await order.save();

  const lender = await User.findById(rental.lenderId).select('email name');
  if (lender) {
    await sendMail({
      to: lender.email,
      subject: `Rental Extended — Order ${order.orderNumber}`,
      text: `Hi ${lender.name}, the borrower extended order ${order.orderNumber} by ${extraDays} day(s). New due date: ${newEnd.toISOString().slice(0, 10)}. Additional fee: NPR ${additionalFee} (${paymentMethod.toUpperCase()}).`,
    });
  }

  return { rental, order, extraDays, additionalFee };
}

async function buyoutRental(rentalId, borrowerId, { paymentMethod = 'cod' }) {
  const rental = await Rental.findOne({ _id: rentalId, borrowerId, deletedAt: null });
  if (!rental) throw new ApiError(404, 'Rental not found.');
  if (rental.status !== 'active') {
    throw new ApiError(409, 'Only active rentals can be converted to a permanent purchase.');
  }

  const [listing, order] = await Promise.all([
    Listing.findById(rental.listingId),
    Order.findById(rental.orderId),
  ]);
  if (!listing || !order) throw new ApiError(404, 'Associated listing or order not found.');

  if ((listing.listingType !== 'both' && listing.listingType !== 'sale') || !Number(listing.salePrice)) {
    throw new ApiError(400, 'This listing is rent-only and cannot be bought permanently.');
  }

  const futureBooked = await getPeakFutureBookedQty(listing._id, rental.dueDate, null, rental._id);
  if (listing.availableQuantity - rental.quantity < futureBooked) {
    throw new ApiError(
      409,
      'Cannot buy out: units are already booked by another student after your rental period.'
    );
  }

  const updatedListing = await Listing.findOneAndUpdate(
    { _id: listing._id, availableQuantity: { $gte: rental.quantity } },
    { $inc: { availableQuantity: -rental.quantity } },
    { new: true }
  );
  if (!updatedListing) {
    throw new ApiError(409, 'Insufficient available stock to complete permanent buyout.');
  }

  const now = new Date();
  const salePriceTotal = roundMoney(Number(listing.salePrice) * rental.quantity);
  const depositApplied = roundMoney(Math.min(rental.depositAmount, salePriceTotal));
  const balanceDue = roundMoney(Math.max(0, salePriceTotal - rental.depositAmount));
  const depositRefund = roundMoney(Math.max(0, rental.depositAmount - salePriceTotal));

  rental.status = 'bought_out';
  rental.returnedAt = now;
  rental.deductionAmount = depositApplied;
  rental.depositRefundedAmount = depositRefund;
  rental.buyout = {
    convertedAt: now,
    salePriceTotal,
    depositApplied,
    balanceDue,
    depositRefund,
    paymentMethod,
  };
  await rental.save();

  order.subtotal = roundMoney(order.subtotal + salePriceTotal);
  order.grandTotal = roundMoney(order.grandTotal + balanceDue);
  order.trackingHistory.push({
    status: 'completed',
    label: 'Purchased Permanently (Rent-to-Own)',
    note: `Sale price NPR ${salePriceTotal} · Deposit applied NPR ${depositApplied} · Balance NPR ${balanceDue} (${paymentMethod.toUpperCase()})`,
    actorRole: 'buyer',
    at: now,
  });

  const openRentals = await Rental.exists({
    orderId: order._id,
    status: { $nin: ['completed', 'bought_out', 'cancelled'] },
    deletedAt: null,
  });
  if (!openRentals && order.status !== 'completed') {
    const comm = calculateCommission(order.subtotal, order.commissionRateSnapshot);
    order.status = 'completed';
    order.settlementStatus = 'released';
    order.commissionAmount = comm.commissionAmount;
    order.sellerPayable = comm.sellerPayable;
    order.completedAt = now;
    await User.findByIdAndUpdate(order.sellerId, {
      $inc: { 'sellerStats.completedOrders': 1 },
    });
  }
  await order.save();

  const lender = await User.findById(rental.lenderId).select('email name');
  if (lender) {
    await sendMail({
      to: lender.email,
      subject: `Rental Converted to Permanent Purchase — Order ${order.orderNumber}`,
      text: `Hi ${lender.name}, the borrower purchased "${listing.title}" permanently from order ${order.orderNumber}. Sale price: NPR ${salePriceTotal}, Deposit applied: NPR ${depositApplied}, Balance due: NPR ${balanceDue} (${paymentMethod.toUpperCase()}).`,
    });
  }

  return { rental, order, buyout: rental.buyout };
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
    status: { $nin: ['completed', 'bought_out', 'cancelled'] },
    deletedAt: null,
  });
  if (!openRentals && order.status !== 'completed') {
    const comm = calculateCommission(order.subtotal, order.commissionRateSnapshot);
    order.status = 'completed';
    order.settlementStatus = 'released';
    order.commissionAmount = comm.commissionAmount;
    order.sellerPayable = comm.sellerPayable; // REQ-61: commission never on deposit
    order.completedAt = new Date();
    order.trackingHistory.push({
      status: 'completed',
      label: 'Return Inspected & Completed',
      note: `Deposit refunded: NPR ${rental.depositRefundedAmount} · Late fee: NPR ${rental.lateFeeAmount}`,
      actorRole: 'seller',
      at: new Date(),
    });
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
  extendRental,
  buyoutRental,
  inspectReturn,
};
