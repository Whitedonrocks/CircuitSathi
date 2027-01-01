const crypto = require('crypto');
const env = require('../config/env');
const { Order, Payment, PlatformSettings } = require('../models');
const { getGateway, esewaGateway, khaltiGateway } = require('./paymentGateways');
const { releaseExpiredReservations } = require('./orderService');
const ApiError = require('../utils/ApiError');

async function markOrdersPaidHeld(payment, gatewayRef, rawPayload) {
  const settings = await PlatformSettings.getSettings();
  const acceptExpiresAt = new Date(
    Date.now() + settings.sellerAcceptTimeoutHours * 60 * 60 * 1000
  );

  // Atomic idempotent payment transition (REQ-39)
  const updatedPayment = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $ne: 'verified' } },
    {
      $set: {
        status: 'verified',
        gatewayRef: gatewayRef || null,
        verifiedAt: new Date(),
        rawGatewayPayload: rawPayload || null,
      },
    },
    { new: true }
  );

  if (!updatedPayment) {
    const existing = await Payment.findById(payment._id).lean();
    return { alreadyVerified: true, payment: existing };
  }

  await Order.updateMany(
    { _id: { $in: updatedPayment.orderIds }, status: 'pending_payment' },
    {
      $set: {
        status: 'paid_held',
        settlementStatus: 'held',
        acceptExpiresAt,
      },
      $push: {
        trackingHistory: {
          status: 'paid_held',
          label:
            updatedPayment.gateway === 'cod'
              ? 'Cash on Delivery Confirmed'
              : 'Payment Verified',
          note:
            updatedPayment.gateway === 'cod'
              ? 'Pay in cash when your parcel arrives.'
              : `Verified via ${updatedPayment.gateway.toUpperCase()}.`,
          actorRole: 'system',
          at: new Date(),
        },
      },
    }
  );

  const orders = await Order.find({ _id: { $in: updatedPayment.orderIds } }).lean();
  return { alreadyVerified: false, payment: updatedPayment.toObject(), orders };
}

async function initiatePayment(buyerId, { checkoutGroupId, gateway = 'esewa', deliveryAddress }) {
  await releaseExpiredReservations();

  const orders = await Order.find({
    checkoutGroupId,
    buyerId,
    status: 'pending_payment',
    deletedAt: null,
  });

  if (orders.length === 0) {
    throw new ApiError(404, 'No pending orders found for this checkout group (reservation may have expired).');
  }

  const totalAmount = orders.reduce((sum, o) => sum + Number(o.grandTotal), 0);
  const transactionUuid = `CS-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  const orderMetaUpdate = {
    paymentMethod: gateway,
    ...(deliveryAddress ? { deliveryAddress } : {}),
  };

  if (gateway === 'cod') {
    const hasAddress =
      Boolean(deliveryAddress?.addressLine) ||
      orders.every((o) => Boolean(o.deliveryAddress?.addressLine));
    if (!hasAddress) {
      throw new ApiError(400, 'Delivery address is required for Cash on Delivery.');
    }

    await Order.updateMany(
      { _id: { $in: orders.map((o) => o._id) }, status: 'pending_payment' },
      { $set: orderMetaUpdate }
    );

    const payment = await Payment.create({
      checkoutGroupId,
      orderIds: orders.map((o) => o._id),
      buyerId,
      gateway: 'cod',
      transactionUuid,
      gatewayRef: 'COD-CONFIRMED',
      amount: totalAmount,
      status: 'initiated',
    });

    const verified = await markOrdersPaidHeld(payment, 'COD-CONFIRMED', {
      method: 'cod',
      deliveryAddress: deliveryAddress || orders[0].deliveryAddress,
    });

    return {
      payment: verified.payment,
      orders: verified.orders,
      gatewayPayload: {
        gateway: 'cod',
        confirmed: true,
        checkoutGroupId,
      },
    };
  }

  await Order.updateMany(
    { _id: { $in: orders.map((o) => o._id) }, status: 'pending_payment' },
    { $set: orderMetaUpdate }
  );

  const gw = getGateway(gateway);
  const successUrl = `${env.clientUrl}/payment/callback?gateway=${gateway}`;
  const failureUrl = `${env.clientUrl}/payment/callback?gateway=${gateway}&failed=1`;

  const initPayload = await gw.initiate({
    amount: totalAmount,
    transactionUuid,
    successUrl,
    failureUrl,
    purchaseOrderName: `CircuitSathi Checkout ${checkoutGroupId}`,
  });

  const payment = await Payment.create({
    checkoutGroupId,
    orderIds: orders.map((o) => o._id),
    buyerId,
    gateway,
    transactionUuid,
    gatewayRef: initPayload.pidx || null,
    amount: totalAmount,
    status: 'initiated',
  });

  return {
    payment: payment.toObject(),
    gatewayPayload: initPayload,
  };
}

/**
 * Verifies eSewa ePay v2 callback payload + HMAC-SHA256 + server-side status check (REQ-36, REQ-39).
 */
async function verifyEsewaCallback(base64Data) {
  const decoded = esewaGateway.decodeEsewaBase64Data(base64Data);
  const { transaction_uuid: transactionUuid, total_amount: totalAmountRaw, status, transaction_code: gatewayRef } = decoded;

  if (!esewaGateway.verifyEsewaCallbackSignature(decoded)) {
    throw new ApiError(400, 'Invalid eSewa response signature.');
  }

  const payment = await Payment.findOne({ transactionUuid, gateway: 'esewa', deletedAt: null });
  if (!payment) {
    throw new ApiError(404, 'Payment record not found.');
  }

  // Idempotent duplicate callback handling (REQ-39)
  if (payment.status === 'verified') {
    return { alreadyVerified: true, payment: payment.toObject() };
  }

  const reportedAmount = Number(String(totalAmountRaw).replace(/,/g, ''));
  if (Math.abs(reportedAmount - Number(payment.amount)) > 0.01) {
    throw new ApiError(400, 'Payment amount mismatch.');
  }

  if (String(status).toUpperCase() !== 'COMPLETE') {
    payment.status = 'failed';
    payment.rawGatewayPayload = decoded;
    await payment.save();
    throw new ApiError(400, `Payment not completed (status: ${status}).`);
  }

  // Secondary server-side verification against eSewa status lookup API
  const statusCheck = await esewaGateway.checkTransactionStatus({
    transactionUuid,
    totalAmount: payment.amount,
  });

  if (String(statusCheck.status).toUpperCase() !== 'COMPLETE') {
    throw new ApiError(400, `Server-side eSewa status check returned "${statusCheck.status}".`);
  }
  if (Math.abs(Number(statusCheck.total_amount) - Number(payment.amount)) > 0.01) {
    throw new ApiError(400, 'Verified eSewa amount does not match expected order total.');
  }

  return markOrdersPaidHeld(payment, gatewayRef || statusCheck.ref_id || null, {
    callback: decoded,
    statusCheck,
  });
}

async function verifyKhaltiCallback({ pidx, transactionUuid }) {
  const query = { gateway: 'khalti', deletedAt: null };
  if (transactionUuid) query.transactionUuid = transactionUuid;
  else query.gatewayRef = pidx;

  const payment = await Payment.findOne(query);
  if (!payment) {
    throw new ApiError(404, 'Khalti payment record not found.');
  }
  if (payment.status === 'verified') {
    return { alreadyVerified: true, payment: payment.toObject() };
  }

  const lookupResult = await khaltiGateway.lookup(pidx);
  if (lookupResult.status !== 'Completed') {
    throw new ApiError(400, `Khalti verification returned status "${lookupResult.status}".`);
  }
  const expectedPaisa = khaltiGateway.rupeesToPaisa(payment.amount);
  if (Number(lookupResult.total_amount) !== expectedPaisa) {
    throw new ApiError(400, 'Khalti verified amount does not match expected order total.');
  }

  return markOrdersPaidHeld(payment, lookupResult.transaction_id || pidx, lookupResult);
}

async function getPaymentByUuid(transactionUuid, user) {
  const payment = await Payment.findOne({ transactionUuid, deletedAt: null })
    .populate('orderIds')
    .lean();
  if (!payment) throw new ApiError(404, 'Payment not found.');

  if (String(payment.buyerId) !== String(user._id) && user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden.');
  }
  return payment;
}

module.exports = {
  initiatePayment,
  verifyEsewaCallback,
  verifyKhaltiCallback,
  getPaymentByUuid,
};
