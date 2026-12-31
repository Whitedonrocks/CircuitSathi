const mongoose = require('mongoose');

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: null },
  },
  { _id: false }
);

const listingSchema = new mongoose.Schema(
  {
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    componentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Component', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    // 'damaged' is strictly disallowed (REQ-52)
    condition: {
      type: String,
      enum: ['new', 'like_new', 'good', 'fair'],
      required: true,
    },
    photos: { type: [photoSchema], default: [] },
    listingType: {
      type: String,
      enum: ['sale', 'rent', 'both'],
      required: true,
    },
    salePrice: { type: Number, default: null, min: 0 },
    dailyRate: { type: Number, default: null, min: 0 },
    deposit: { type: Number, default: null, min: 0 },
    maxRentalDays: { type: Number, default: null, min: 1, max: 180 },
    totalQuantity: { type: Number, required: true, min: 1 },
    availableQuantity: { type: Number, required: true, min: 0 },
    // Optimistic lock bumped during rental overlap checks to prevent race overbooking
    bookingVersion: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'paused'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String, default: null },
    avgRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

listingSchema.index({ status: 1, listingType: 1, availableQuantity: 1 });
listingSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.model('Listing', listingSchema);
