const cron = require('node-cron');
const { sendMail } = require('../config/mailer');
const { Order, Rental, User, Payment } = require('../models');
const {
  releaseExpiredReservations,
  finalizeSaleCompletion,
  releaseOrderStockAtomic,
} = require('../services/orderService');
const { MS_PER_DAY } = require('../services/rentalMath');

/**
 * REQ-62: Auto-confirm sale orders once disputeWindowDays after handover expires.
 */
async function autoConfirmDeliveredOrders(now = new Date()) {
  const dueOrders = await Order.find({
    orderType: 'sale',
    status: 'handed_over',
    'handover.autoConfirmAt': { $lte: now },
    deletedAt: null,
  });

  let count = 0;
  for (const order of dueOrders) {
    await finalizeSaleCompletion(order);
    count += 1;
  }
  return count;
}

/**
 * REQ-32: Send reminder emails 1 day before rental due date (idempotent).
 */
async function sendRentalDueReminders(now = new Date()) {
  const tomorrow = new Date(now.getTime() + MS_PER_DAY);
  const dueSoon = await Rental.find({
    status: 'active',
    reminderSentAt: null,
    dueDate: { $lte: tomorrow, $gte: new Date(now.getTime() - MS_PER_DAY) },
    deletedAt: null,
  })
    .populate('borrowerId', 'email name')
    .populate('listingId', 'title');

  let count = 0;
  for (const rental of dueSoon) {
    if (rental.borrowerId?.email) {
      await sendMail({
        to: rental.borrowerId.email,
        subject: `Rental Due Reminder: ${rental.listingId?.title || 'Component'}`,
        text: `Hi ${rental.borrowerId.name}, your rental of "${rental.listingId?.title || 'item'}" is due on ${new Date(rental.dueDate).toISOString().slice(0, 10)}. Please submit return on time to avoid late fees.`,
      });
    }
    rental.reminderSentAt = now;
    await rental.save();
    count += 1;
  }
  return count;
}

/**
 * Auto-refund paid_held orders if seller fails to respond within 48h (sellerAcceptTimeoutHours).
 */
async function expireUnacceptedOrders(now = new Date()) {
  const staleOrders = await Order.find({
    status: 'paid_held',
    acceptExpiresAt: { $lte: now },
    deletedAt: null,
  });

  let count = 0;
  for (const order of staleOrders) {
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, status: 'paid_held' },
      {
        $set: {
          status: 'refunded',
          settlementStatus: 'refunded',
          rejectionReason: 'Seller did not accept within the allowed SLA window.',
          commissionAmount: 0,
          sellerPayable: 0,
          refundAmount: order.grandTotal,
        },
      },
      { new: true }
    );
    if (!claimed) continue;
    await releaseOrderStockAtomic(claimed);
    await claimed.save();

    const payment = await Payment.findOne({ checkoutGroupId: claimed.checkoutGroupId, deletedAt: null });
    if (payment) {
      payment.refundAmount = Math.min(payment.amount, Number(payment.refundAmount || 0) + claimed.grandTotal);
      payment.status = payment.refundAmount >= payment.amount ? 'refunded' : 'partially_refunded';
      payment.refundedAt = new Date();
      await payment.save();
    }

    const buyer = await User.findById(claimed.buyerId).select('email name');
    if (buyer) {
      await sendMail({
        to: buyer.email,
        subject: `Order ${claimed.orderNumber} auto-refunded`,
        text: `Hi ${buyer.name}, the seller did not respond in time for order ${claimed.orderNumber}. A simulated full refund of NPR ${claimed.grandTotal} has been recorded.`,
      });
    }
    count += 1;
  }
  return count;
}

function startCronJobs() {
  // Every minute: release expired 15-min reservations & check auto-confirmations
  cron.schedule('* * * * *', async () => {
    try {
      await releaseExpiredReservations();
      await autoConfirmDeliveredOrders();
    } catch (err) {
      console.error('[cron] reservation/autoconfirm job error:', err.message);
    }
  });

  // Every hour: rental due reminders + seller acceptance timeout refunds
  cron.schedule('0 * * * *', async () => {
    try {
      await sendRentalDueReminders();
      await expireUnacceptedOrders();
    } catch (err) {
      console.error('[cron] reminder/timeout job error:', err.message);
    }
  });
}

module.exports = {
  releaseExpiredReservations,
  autoConfirmDeliveredOrders,
  sendRentalDueReminders,
  expireUnacceptedOrders,
  startCronJobs,
};
