const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    checkoutGroupId: { type: String, required: true, index: true },
    orderIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true }],
    buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    gateway: { type: String, enum: ['esewa', 'khalti', 'cod'], required: true },
    transactionUuid: { type: String, required: true, unique: true },
    gatewayRef: { type: String, default: null },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['initiated', 'verified', 'failed', 'refunded', 'partially_refunded'],
      default: 'initiated',
      index: true,
    },
    verifiedAt: { type: Date, default: null },
    rawGatewayPayload: { type: mongoose.Schema.Types.Mixed, default: null },
    refundAmount: { type: Number, default: 0, min: 0 },
    refundedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
