const mongoose = require('mongoose');

const platformSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    commissionRatePercent: { type: Number, default: 5, min: 0, max: 20 },
    lateFeeMultiplier: { type: Number, default: 1.5, min: 0, max: 10 },
    maxLateFeePercentOfDeposit: { type: Number, default: 100, min: 0, max: 100 },
    disputeWindowDays: { type: Number, default: 3, min: 1, max: 30 },
    reservationTimeoutMinutes: { type: Number, default: 15, min: 5, max: 60 },
    sellerAcceptTimeoutHours: { type: Number, default: 48, min: 1, max: 168 },
    lostItemGraceDays: { type: Number, default: 7, min: 1, max: 60 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

platformSettingsSchema.statics.getSettings = async function getSettings() {
  let doc = await this.findOne({ key: 'default' });
  if (!doc) {
    doc = await this.create({ key: 'default' });
  }
  return doc;
};

module.exports = mongoose.model('PlatformSettings', platformSettingsSchema);
