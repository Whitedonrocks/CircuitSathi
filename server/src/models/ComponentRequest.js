const mongoose = require('mongoose');

const componentRequestSchema = new mongoose.Schema(
  {
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    datasheetUrl: { type: String, default: '', trim: true },
    notes: { type: String, default: '', maxlength: 1000 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    adminNote: { type: String, default: null },
    resolvedComponentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Component', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ComponentRequest', componentRequestSchema);
