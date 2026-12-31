const mongoose = require('mongoose');

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: null },
  },
  { _id: false }
);

const disputeSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    raisedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    againstUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: {
      type: String,
      enum: ['wrong_item', 'faulty', 'damaged', 'not_received', 'unreturned_lost', 'other'],
      required: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    evidencePhotos: { type: [photoSchema], default: [] },
    status: {
      type: String,
      enum: ['open', 'under_review', 'resolved'],
      default: 'open',
      index: true,
    },
    resolution: {
      outcome: {
        type: String,
        enum: ['release_to_seller', 'partial_refund', 'full_refund', 'forfeit_deposit', null],
        default: null,
      },
      refundAmount: { type: Number, default: 0, min: 0 },
      depositDeduction: { type: Number, default: 0, min: 0 },
      suspendUser: { type: Boolean, default: false },
      adminNote: { type: String, default: '' },
      resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      resolvedAt: { type: Date, default: null },
    },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

disputeSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Dispute', disputeSchema);
