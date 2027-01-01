const mongoose = require('mongoose');

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: null },
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    componentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Component', required: true },
    titleSnapshot: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, default: 0, min: 0 },
    dailyRate: { type: Number, default: 0, min: 0 },
    depositPerUnit: { type: Number, default: 0, min: 0 },
    rentalDays: { type: Number, default: 0, min: 0 },
    lineSubtotal: { type: Number, required: true, min: 0 },
    lineDeposit: { type: Number, default: 0, min: 0 },
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    checkoutGroupId: { type: String, required: true, index: true },
    buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    orderType: { type: String, enum: ['sale', 'rental'], required: true },
    rentalStartDate: { type: Date, default: null },
    rentalEndDate: { type: Date, default: null },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    depositTotal: { type: Number, default: 0, min: 0 },
    commissionRateSnapshot: { type: Number, default: 5, min: 0, max: 20 },
    commissionAmount: { type: Number, default: 0, min: 0 },
    sellerPayable: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: ['esewa', 'khalti', 'cod', null], default: null },
    deliveryAddress: {
      recipientName: { type: String, default: '' },
      phone: { type: String, default: '' },
      addressLine: { type: String, default: '' },
      city: { type: String, default: '' },
      landmark: { type: String, default: '' },
      notes: { type: String, default: '' },
    },
    status: {
      type: String,
      enum: [
        'pending_payment',
        'paid_held',
        'accepted',
        'out_for_delivery',
        'handed_over',
        'rented',
        'returned',
        'disputed',
        'completed',
        'cancelled',
        'refunded',
      ],
      default: 'pending_payment',
      index: true,
    },
    deliveryTracking: {
      dispatchedAt: { type: Date, default: null },
      carrierName: { type: String, default: '' },
      riderPhone: { type: String, default: '' },
      estimatedDelivery: { type: String, default: '' },
      trackingNote: { type: String, default: '' },
    },
    trackingHistory: {
      type: [
        new mongoose.Schema(
          {
            status: { type: String, required: true },
            label: { type: String, required: true },
            note: { type: String, default: '' },
            actorRole: {
              type: String,
              enum: ['buyer', 'seller', 'admin', 'system'],
              default: 'system',
            },
            at: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    settlementStatus: {
      type: String,
      enum: ['none', 'held', 'frozen', 'released', 'refunded'],
      default: 'none',
    },
    reservationExpiresAt: { type: Date, default: null, index: true },
    acceptExpiresAt: { type: Date, default: null, index: true },
    handover: {
      sellerConfirmedAt: { type: Date, default: null },
      sellerNotes: { type: String, default: '' },
      sellerPhotos: { type: [photoSchema], default: [] },
      buyerConfirmedAt: { type: Date, default: null },
      autoConfirmAt: { type: Date, default: null, index: true },
    },
    rejectionReason: { type: String, default: null },
    refundAmount: { type: Number, default: 0, min: 0 },
    completedAt: { type: Date, default: null },
    stockRestoredAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

orderSchema.index({ buyerId: 1, createdAt: -1 });
orderSchema.index({ sellerId: 1, status: 1 });

module.exports = mongoose.model('Order', orderSchema);
