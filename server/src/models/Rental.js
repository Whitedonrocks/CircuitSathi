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
      inspectedAt: { type: Date, default: null },
      lenderNotes: { type: String, default: '' },
      lenderPhotos: { type: [photoSchema], default: [] },
      passed: { type: Boolean, default: null },
    },
    reminderSentAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Overlap detection index (REQ-30)
rentalSchema.index({ listingId: 1, status: 1, startDate: 1, dueDate: 1 });

module.exports = mongoose.model('Rental', rentalSchema);
