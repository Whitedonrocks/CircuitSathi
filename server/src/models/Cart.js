const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema(
  {
    listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    mode: { type: String, enum: ['sale', 'rent'], required: true },
    quantity: { type: Number, required: true, min: 1 },
    rentalStartDate: { type: Date, default: null },
    rentalEndDate: { type: Date, default: null },
  },
  { _id: true }
);

const cartSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cart', cartSchema);
