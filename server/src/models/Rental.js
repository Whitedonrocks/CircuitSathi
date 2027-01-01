const mongoose = require('mongoose');

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: null },
  },
  { _id: false }
);

const rentalSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    borrowerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    lenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    startDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    returnedAt: { type: Date, default: null },
    dailyRate: { type: Number, required: true, min: 0 },
    depositAmount: { type: Number, required: true, min: 0 },
    lateFeeAmount: { type: Number, default: 0, min: 0 },
    deductionAmount: { type: Number, default: 0, min: 0 },
    depositRefundedAmount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: [
        'reserved',
        'active',
        'return_submitted',
        'inspected_ok',
        'bought_out',
        'disputed',
        'completed',
        'cancelled',
      ],
      default: 'reserved',
      index: true,
    },
    returnInspection: {
      submittedAt: { type: Date, default: null },
      borrowerNotes: { type: String, default: '' },
      borrowerPhotos: { type: [photoSchema], default: [] },
      returnMethod: { type: String, enum: ['in_person', 'courier', ''], default: '' },
      returnCarrier: { type: String, default: '' },
      returnTrackingNote: { type: String, default: '' },
      inspectedAt: { type: Date, default: null },
      lenderNotes: { type: String, default: '' },
      lenderPhotos: { type: [photoSchema], default: [] },
      passed: { type: Boolean, default: null },
    },
    extensions: {
      type: [
        new mongoose.Schema(
          {
            previousDueDate: { type: Date, required: true },
            newDueDate: { type: Date, required: true },
            extraDays: { type: Number, required: true, min: 1 },
            additionalFee: { type: Number, required: true, min: 0 },
            paymentMethod: { type: String, enum: ['esewa', 'khalti', 'cod'], default: 'cod' },
            extendedAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    buyout: {
      convertedAt: { type: Date, default: null },
      salePriceTotal: { type: Number, default: 0 },
      depositApplied: { type: Number, default: 0 },
      balanceDue: { type: Number, default: 0 },
      depositRefund: { type: Number, default: 0 },
      paymentMethod: { type: String, enum: ['esewa', 'khalti', 'cod', null], default: null },
    },
    reminderSentAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Overlap detection index (REQ-30)
rentalSchema.index({ listingId: 1, status: 1, startDate: 1, dueDate: 1 });

module.exports = mongoose.model('Rental', rentalSchema);
