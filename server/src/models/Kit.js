const mongoose = require('mongoose');

const kitItemSchema = new mongoose.Schema(
  {
    componentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Component', required: true },
    quantity: { type: Number, required: true, min: 1, max: 20, default: 1 },
  },
  { _id: false }
);

const kitSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 1000 },
    boardComponentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Component', required: true },
    items: { type: [kitItemSchema], default: [] },
    lastCompatibilitySummary: {
      overallStatus: {
        type: String,
        enum: ['compatible', 'warning', 'incompatible', 'unverified', null],
        default: null,
      },
      checkedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Kit', kitSchema);
