const crypto = require('crypto');
const { runInTransaction } = require('../config/db');
const { sendMail } = require('../config/mailer');
const { Cart, Listing, Order, Rental, PlatformSettings, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { generateOrderNumber } = require('../utils/crypto');
const { calculateRentalPricing, calculateCommission, startOfUtcDay } = require('./rentalMath');
const { getOverlappingBookedQty, getPeakFutureBookedQty } = require('./rentalAvailability');

async function releaseOrderStockAtomic(order, session = null) {
  if (!order || order.stockRestoredAt) return;
  const opts = session ? { session } : {};

  if (order.orderType === 'sale') {
    for (const item of order.items) {
      await Listing.updateOne(
        { _id: item.listingId },
        { $inc: { availableQuantity: item.quantity } },
        opts
      );
    }
  } else {
    await Rental.updateMany(
      { orderId: order._id, status: { $in: ['reserved', 'active'] } },
      { $set: { status: 'cancelled' } },
      opts
    );
  }
  order.stockRestoredAt = new Date();
}

/**
 * Releases expired pending_payment reservations atomically (REQ-26).
 * Safe to invoke both from node-cron AND lazily on checkout/reads.
 */
async function releaseExpiredReservations(now = new Date()) {
  const expired = await Order.find({
    status: 'pending_payment',
    reservationExpiresAt: { $lte: now },
    deletedAt: null,
  });

  let count = 0;
  for (const order of expired) {
    // Conditional transition ensures two workers cannot double-restore stock
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, status: 'pending_payment', stockRestoredAt: null },
      { $set: { status: 'cancelled', settlementStatus: 'none' } },
      { new: true }
    );
    if (!claimed) continue;
    await releaseOrderStockAtomic(claimed);
    await claimed.save();
    count += 1;
  }
  return count;
}

/**
 * Atomic checkout (REQ-24, REQ-25, REQ-26, REQ-27, REQ-60):
 * Splits cart items into homogeneous orders grouped by (sellerId, orderType, rentalWindowKey)
 * linked by a single checkoutGroupId.
 */
async function checkout(buyerId, { deliveryAddress } = {}) {
  await releaseExpiredReservations();

  const cart = await Cart.findOne({ userId: buyerId });
  if (!cart || !cart.items || cart.items.length === 0) {
    throw new ApiError(400, 'Your cart is empty.');
  }

  const settings = await PlatformSettings.getSettings();
  const reservationExpiresAt = new Date(
    Date.now() + settings.reservationTimeoutMinutes * 60 * 1000
  );
  const checkoutGroupId = `CHK-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  // Group cart entries into homogeneous orders
  const groups = new Map();
  for (const ci of cart.items) {
    const listing = await Listing.findOne({ _id: ci.listingId, deletedAt: null });
    if (!listing || listing.status !== 'approved') {
      throw new ApiError(409, 'One or more items in your cart are no longer available.');
    }
    if (String(listing.sellerId) === String(buyerId)) {
      throw new ApiError(403, 'You cannot buy or rent your own listing (REQ-60).');
    }

    let windowKey = 'sale';
    let rentalStartDate = null;
    let rentalEndDate = null;
    if (ci.mode === 'rent') {
      if (!ci.rentalStartDate || !ci.rentalEndDate) {
        throw new ApiError(400, `Missing rental dates for "${listing.title}".`);
      }
      rentalStartDate = startOfUtcDay(ci.rentalStartDate);
      rentalEndDate = startOfUtcDay(ci.rentalEndDate);
      if (rentalStartDate < startOfUtcDay(new Date())) {
        throw new ApiError(400, `Rental start date cannot be in the past for "${listing.title}".`);
      }
      windowKey = `${rentalStartDate.toISOString().slice(0, 10)}_${rentalEndDate.toISOString().slice(0, 10)}`;
    }

    const key = `${listing.sellerId}_${ci.mode}_${windowKey}`;
    if (!groups.has(key)) {
      groups.set(key, {
        sellerId: listing.sellerId,
        orderType: ci.mode === 'rent' ? 'rental' : 'sale',
        rentalStartDate,
        rentalEndDate,
        entries: [],
      });
    }
    groups.get(key).entries.push({ cartItem: ci, listing });
  }

  // Reserve atomically with compensating rollback on standalone MongoDB
  // (and full ACID transaction on replica sets / Atlas).
  const createdOrders = await runInTransaction(async (session) => {
    const decrementedSales = [];
    const reservedRentalIds = [];
    const createdOrderIds = [];
    const orders = [];

    try {
      for (const group of groups.values()) {
        const orderItems = [];
        let subtotal = 0;
        let depositTotal = 0;
        const rentalDrafts = [];

        for (const { cartItem, listing: staleListing } of group.entries) {
          const liveQuery = Listing.findOne({ _id: staleListing._id, deletedAt: null });
          if (session) liveQuery.session(session);
          const listing = await liveQuery;
          if (!listing || listing.status !== 'approved') {
            throw new ApiError(409, `"${staleListing.title}" is no longer available.`);
          }

          if (group.orderType === 'sale') {
            if (listing.listingType !== 'sale' && listing.listingType !== 'both') {
              throw new ApiError(409, `"${listing.title}" is no longer for sale.`);
            }

            // Dual-mode ('both') stock validation: protect future committed rentals
            if (listing.listingType === 'both') {
              const peakBooked = await getPeakFutureBookedQty(listing._id, new Date(), session);
              if (listing.availableQuantity - cartItem.quantity < peakBooked) {
                throw new ApiError(
                  409,
                  `Cannot sell ${cartItem.quantity} unit(s) of "${listing.title}": ${peakBooked} unit(s) are reserved for upcoming rentals.`
                );
              }
            }

            // Atomic conditional decrement (zero overselling!)
            const updated = await Listing.findOneAndUpdate(
              {
                _id: listing._id,
                status: 'approved',
                deletedAt: null,
                availableQuantity: { $gte: cartItem.quantity },
              },
              { $inc: { availableQuantity: -cartItem.quantity } },
              { new: true, ...(session ? { session } : {}) }
            );
            if (!updated) {
              throw new ApiError(
                409,
                `Insufficient stock for "${listing.title}". Another buyer may have just reserved the last unit.`
              );
            }
            decrementedSales.push({ listingId: listing._id, qty: cartItem.quantity });

            const lineSubtotal = Number(listing.salePrice) * cartItem.quantity;
            subtotal += lineSubtotal;
            orderItems.push({
              listingId: listing._id,
              componentId: listing.componentId,
              titleSnapshot: listing.title,
              quantity: cartItem.quantity,
              unitPrice: listing.salePrice,
              dailyRate: 0,
              depositPerUnit: 0,
              rentalDays: 0,
              lineSubtotal,
              lineDeposit: 0,
            });
          } else {
            if (listing.listingType !== 'rent' && listing.listingType !== 'both') {
              throw new ApiError(409, `"${listing.title}" is no longer available for rent.`);
            }
            const pricing = calculateRentalPricing({
              dailyRate: listing.dailyRate,
              depositPerUnit: listing.deposit,
              quantity: cartItem.quantity,
              startDate: group.rentalStartDate,
              endDate: group.rentalEndDate,
            });
            if (listing.maxRentalDays && pricing.rentalDays > listing.maxRentalDays) {
              throw new ApiError(
                400,
                `Max rental duration for "${listing.title}" is ${listing.maxRentalDays} days.`
              );
            }

            // Optimistic concurrency retry loop on listing.bookingVersion (REQ-30)
            let reserved = false;
            for (let attempt = 0; attempt < 5; attempt += 1) {
              const currQ = Listing.findById(listing._id);
              if (session) currQ.session(session);
              const curr = await currQ;
              if (!curr || curr.status !== 'approved') {
                throw new ApiError(409, `"${listing.title}" is no longer available.`);
              }
              const overlap = await getOverlappingBookedQty(
                listing._id,
                group.rentalStartDate,
                group.rentalEndDate,
                session
              );
              if (overlap + cartItem.quantity > curr.availableQuantity) {
                throw new ApiError(
                  409,
                  `Rental dates conflict with existing bookings for "${listing.title}".`
                );
              }
              const bumped = await Listing.findOneAndUpdate(
                { _id: curr._id, bookingVersion: curr.bookingVersion, status: 'approved' },
                { $inc: { bookingVersion: 1 } },
                { new: true, ...(session ? { session } : {}) }
              );
              if (bumped) {
                reserved = true;
                break;
              }
            }
            if (!reserved) {
              throw new ApiError(409, `Concurrent rental conflict for "${listing.title}". Please retry.`);
            }

            subtotal += pricing.rentalFee;
            depositTotal += pricing.depositTotal;
            orderItems.push({
              listingId: listing._id,
              componentId: listing.componentId,
              titleSnapshot: listing.title,
              quantity: cartItem.quantity,
              unitPrice: 0,
              dailyRate: listing.dailyRate,
              depositPerUnit: listing.deposit,
              rentalDays: pricing.rentalDays,
              lineSubtotal: pricing.rentalFee,
              lineDeposit: pricing.depositTotal,
            });
            rentalDrafts.push({
              listingId: listing._id,
              lenderId: group.sellerId,
              quantity: cartItem.quantity,
              startDate: group.rentalStartDate,
              dueDate: group.rentalEndDate,
              dailyRate: listing.dailyRate,
              depositAmount: pricing.depositTotal,
            });
          }
        }

        const comm = calculateCommission(subtotal, settings.commissionRatePercent);
        const [order] = await Order.create(
          [
            {
              orderNumber: generateOrderNumber(),
              checkoutGroupId,
              buyerId,
              sellerId: group.sellerId,
              orderType: group.orderType,
              rentalStartDate: group.rentalStartDate,
              rentalEndDate: group.rentalEndDate,
              items: orderItems,
              subtotal,
              depositTotal,
              commissionRateSnapshot: comm.commissionRatePercent,
              commissionAmount: comm.commissionAmount,
              sellerPayable: comm.sellerPayable,
              grandTotal: subtotal + depositTotal,
              ...(deliveryAddress ? { deliveryAddress } : {}),
              status: 'pending_payment',
              settlementStatus: 'none',
              reservationExpiresAt,
              trackingHistory: [
                {
                  status: 'pending_payment',
                  label: 'Order Placed',
                  note: 'Stock reserved for 15 minutes',
                  actorRole: 'buyer',
                  at: new Date(),
                },
              ],
            },
          ],
          session ? { session } : {}
        );
        createdOrderIds.push(order._id);

        for (const rd of rentalDrafts) {
          const [rental] = await Rental.create(
            [
              {
                orderId: order._id,
                listingId: rd.listingId,
                borrowerId: buyerId,
                lenderId: rd.lenderId,
                quantity: rd.quantity,
                startDate: rd.startDate,
                dueDate: rd.dueDate,
                dailyRate: rd.dailyRate,
                depositAmount: rd.depositAmount,
                status: 'reserved',
              },
            ],
            session ? { session } : {}
          );
          reservedRentalIds.push(rental._id);
        }

        orders.push(order);
      }

      // Clear buyer cart on success
      await Cart.updateOne(
        { userId: buyerId },
        { $set: { items: [] } },
        session ? { session } : {}
      );
      return orders;
    } catch (err) {
      // Standalone MongoDB rollback compensation
      if (!session) {
        for (const d of decrementedSales) {
          await Listing.updateOne({ _id: d.listingId }, { $inc: { availableQuantity: d.qty } });
        }
        if (reservedRentalIds.length > 0) {
          await Rental.deleteMany({ _id: { $in: reservedRentalIds } });
        }
        if (createdOrderIds.length > 0) {
          await Order.deleteMany({ _id: { $in: createdOrderIds } });
        }
      }
      throw err;
    }
  });

  const grandTotal = createdOrders.reduce((sum, o) => sum + o.grandTotal, 0);
  return {
    checkoutGroupId,
    reservationExpiresAt,
    grandTotal,
    orders: createdOrders,
  };
}

async function listOrders(userId, { role = 'buyer', status } = {}) {
  await releaseExpiredReservations();
  const filter = { deletedAt: null };
  if (role === 'seller') filter.sellerId = userId;
  else filter.buyerId = userId;
  if (status) filter.status = status;

  return Order.find(filter)
    .populate('buyerId', 'name email phone')
    .populate('sellerId', 'name email phone sellerStats')
    .sort({ createdAt: -1 })
    .lean();
}

async function getOrderById(orderId, user) {
  await releaseExpiredReservations();
  const order = await Order.findOne({ _id: orderId, deletedAt: null })
    .populate('buyerId', 'name email phone')
    .populate('sellerId', 'name email phone sellerStats')
    .lean();
  if (!order) throw new ApiError(404, 'Order not found.');

  const isBuyer = String(order.buyerId._id) === String(user._id);
  const isSeller = String(order.sellerId._id) === String(user._id);
  if (!isBuyer && !isSeller && user.role !== 'admin') {
    throw new ApiError(403, 'You do not have access to this order.');
  }

  const { Payment, Dispute, Review } = require('../models');
  const [rentals, payment, dispute, reviews] = await Promise.all([
    Rental.find({ orderId: order._id, deletedAt: null })
      .populate('listingId', 'title listingType salePrice dailyRate deposit maxRentalDays availableQuantity')
      .lean(),
    Payment.findOne({ checkoutGroupId: order.checkoutGroupId, deletedAt: null }).lean(),
    Dispute.findOne({ orderId: order._id, deletedAt: null }).lean(),
    Review.find({ orderId: order._id }).lean(),
  ]);

  return { order, rentals, payment, dispute, reviews };
}

async function cancelPendingOrder(orderId, buyerId) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, buyerId, status: 'pending_payment', deletedAt: null },
    {
      $set: { status: 'cancelled', settlementStatus: 'none' },
      $push: {
        trackingHistory: {
          status: 'cancelled',
          label: 'Reservation Cancelled',
          note: 'Cancelled by buyer; stock restored',
          actorRole: 'buyer',
          at: new Date(),
        },
      },
    },
    { new: true }
  );
  if (!order) {
    throw new ApiError(409, 'Only pending_payment orders belonging to you can be cancelled.');
  }
  await releaseOrderStockAtomic(order);
  await order.save();
  return order;
}

async function acceptOrder(orderId, sellerId) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, sellerId, status: 'paid_held', deletedAt: null },
    {
      $set: { status: 'accepted' },
      $push: {
        trackingHistory: {
          status: 'accepted',
          label: 'Accepted by Seller',
          note: 'Seller accepted the order and is preparing your parcel',
          actorRole: 'seller',
          at: new Date(),
        },
      },
    },
    { new: true }
  );
  if (!order) {
    throw new ApiError(409, 'Order is not in paid_held state or does not belong to you.');
  }
  const buyer = await User.findById(order.buyerId).select('email name');
  if (buyer) {
    await sendMail({
      to: buyer.email,
      subject: `Order ${order.orderNumber} accepted by seller`,
      text: `Hi ${buyer.name}, your seller has accepted order ${order.orderNumber}. Coordinate handover with the seller.`,
    });
  }
  return order;
}

async function rejectOrder(orderId, sellerId, reason) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, sellerId, status: 'paid_held', deletedAt: null },
    {
      $set: {
        status: 'refunded',
        settlementStatus: 'refunded',
        rejectionReason: reason,
      },
      $push: {
        trackingHistory: {
          status: 'refunded',
          label: 'Rejected by Seller',
          note: reason,
          actorRole: 'seller',
          at: new Date(),
        },
      },
    },
    { new: true }
  );
  if (!order) {
    throw new ApiError(409, 'Order is not in paid_held state or does not belong to you.');
  }

  // REQ-61: Refunded order incurs 0 commission
  order.commissionAmount = 0;
  order.sellerPayable = 0;
  order.refundAmount = order.grandTotal;
  await releaseOrderStockAtomic(order);
  await order.save();

  const { Payment } = require('../models');
  const payment = await Payment.findOne({ checkoutGroupId: order.checkoutGroupId, deletedAt: null });
  if (payment) {
    const newRefundTotal = Number(payment.refundAmount || 0) + order.grandTotal;
    payment.refundAmount = Math.min(payment.amount, newRefundTotal);
    payment.status = payment.refundAmount >= payment.amount ? 'refunded' : 'partially_refunded';
    payment.refundedAt = new Date();
    await payment.save();
  }

  const buyer = await User.findById(order.buyerId).select('email name');
  if (buyer) {
    await sendMail({
      to: buyer.email,
      subject: `Order ${order.orderNumber} rejected & refunded`,
      text: `Hi ${buyer.name}, your order ${order.orderNumber} was rejected (${reason}). A simulated full refund of NPR ${order.grandTotal} has been recorded.`,
    });
  }
  return order;
}

async function markOutForDelivery(
  orderId,
  sellerId,
  { carrierName = '', riderPhone = '', estimatedDelivery = '', trackingNote = '' } = {}
) {
  const now = new Date();
  const noteParts = [
    carrierName ? `Via ${carrierName}` : '',
    estimatedDelivery ? `ETA: ${estimatedDelivery}` : '',
    trackingNote,
  ].filter(Boolean);

  const order = await Order.findOneAndUpdate(
    { _id: orderId, sellerId, status: 'accepted', deletedAt: null },
    {
      $set: {
        status: 'out_for_delivery',
        deliveryTracking: {
          dispatchedAt: now,
          carrierName,
          riderPhone,
          estimatedDelivery,
          trackingNote,
        },
      },
      $push: {
        trackingHistory: {
          status: 'out_for_delivery',
          label: 'Out for Delivery',
          note: noteParts.join(' · ') || 'Seller dispatched the parcel for delivery.',
          actorRole: 'seller',
          at: now,
        },
      },
    },
    { new: true }
  );

  if (!order) {
    throw new ApiError(409, 'Only accepted orders belonging to you can be marked out for delivery.');
  }

  const buyer = await User.findById(order.buyerId).select('email name');
  if (buyer) {
    const details = [
      carrierName ? `Courier: ${carrierName}` : null,
      riderPhone ? `Phone: ${riderPhone}` : null,
      estimatedDelivery ? `ETA: ${estimatedDelivery}` : null,
      trackingNote ? `Note: ${trackingNote}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
    await sendMail({
      to: buyer.email,
      subject: `Order ${order.orderNumber} is Out for Delivery`,
      text: `Hi ${buyer.name}, your order ${order.orderNumber} is now out for delivery.${details ? ` (${details})` : ''}`,
    });
  }
  return order;
}

async function confirmHandover(orderId, sellerId, { notes = '', photos = [] }) {
  const order = await Order.findOne({ _id: orderId, sellerId, deletedAt: null });
  if (!order) throw new ApiError(404, 'Order not found.');
  if (order.status !== 'accepted' && order.status !== 'out_for_delivery') {
    throw new ApiError(409, 'Order must be accepted or out for delivery before recording handover.');
  }

  const settings = await PlatformSettings.getSettings();
  const now = new Date();
  const nextStatus = order.orderType === 'rental' ? 'rented' : 'handed_over';

  order.status = nextStatus;
  order.handover = {
    ...(order.handover?.toObject ? order.handover.toObject() : order.handover),
    sellerConfirmedAt: now,
    sellerNotes: notes,
    sellerPhotos: photos,
    autoConfirmAt:
      order.orderType === 'sale'
        ? new Date(now.getTime() + settings.disputeWindowDays * 24 * 60 * 60 * 1000)
        : null,
  };
  order.trackingHistory.push({
    status: nextStatus,
    label: order.orderType === 'rental' ? 'Delivered — Rental Active' : 'Delivered / Handed Over',
    note: notes || 'Parcel delivered to buyer.',
    actorRole: 'seller',
    at: now,
  });
  await order.save();

  if (order.orderType === 'rental') {
    await Rental.updateMany(
      { orderId: order._id, status: 'reserved' },
      { $set: { status: 'active' } }
    );
  }
  return order;
}

async function finalizeSaleCompletion(order) {
  const now = new Date();
  const comm = calculateCommission(order.subtotal, order.commissionRateSnapshot);
  order.status = 'completed';
  order.settlementStatus = 'released';
  order.commissionAmount = comm.commissionAmount;
  order.sellerPayable = comm.sellerPayable;
  order.completedAt = now;
  order.handover.buyerConfirmedAt = order.handover.buyerConfirmedAt || now;
  order.trackingHistory.push({
    status: 'completed',
    label: 'Order Completed',
    note: 'Receipt confirmed and settlement released.',
    actorRole: 'buyer',
    at: now,
  });
  await order.save();

  await User.findByIdAndUpdate(order.sellerId, {
    $inc: { 'sellerStats.completedOrders': 1 },
  });
  return order;
}

async function confirmReceipt(orderId, buyerId) {
  const order = await Order.findOne({ _id: orderId, buyerId, deletedAt: null });
  if (!order) throw new ApiError(404, 'Order not found.');
  if (order.orderType !== 'sale' || order.status !== 'handed_over') {
    throw new ApiError(409, 'Only handed_over sale orders can be receipt-confirmed.');
  }
  return finalizeSaleCompletion(order);
}

module.exports = {
  releaseOrderStockAtomic,
  releaseExpiredReservations,
  checkout,
  listOrders,
  getOrderById,
  cancelPendingOrder,
  acceptOrder,
  rejectOrder,
  markOutForDelivery,
  confirmHandover,
  finalizeSaleCompletion,
  confirmReceipt,
};
