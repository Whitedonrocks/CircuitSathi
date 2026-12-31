const mongoose = require('mongoose');

const pinsRequiredSchema = new mongoose.Schema(
  {
    digital: { type: Number, default: 0, min: 0 },
    analog: { type: Number, default: 0, min: 0 },
    pwm: { type: Number, default: 0, min: 0 },
    i2c: { type: Number, default: 0, min: 0 },
    spi: { type: Number, default: 0, min: 0 },
    uart: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const specsSchema = new mongoose.Schema(
  {
    logicVoltage: { type: Number, default: null }, // e.g., 3.3 or 5
    logicVoltageTolerantMax: { type: Number, default: null }, // e.g., 5 for 5V-tolerant inputs
    supplyVoltageMin: { type: Number, default: null },
    supplyVoltageMax: { type: Number, default: null },
    supplyRail: { type: String, enum: ['3.3v', '5v', 'external', 'passive', null], default: null },
    interfaces: {
      type: [String],
      enum: ['digital', 'analog', 'pwm', 'i2c', 'spi', 'uart', 'passive'],
      default: [],
    },
    i2cAddresses: { type: [String], default: [] }, // e.g., ['0x68', '0x69']
    defaultI2cAddress: { type: String, default: null },
    currentDrawMa: { type: Number, default: null, min: 0 },
    pinsRequired: { type: pinsRequiredSchema, default: () => ({}) },
    isPassiveAccessory: { type: Boolean, default: false },
  },
  { _id: false }
);

const boardSpecsSchema = new mongoose.Schema(
  {
    digitalPins: { type: Number, default: 0, min: 0 },
    analogPins: { type: Number, default: 0, min: 0 },
    pwmPins: { type: Number, default: 0, min: 0 },
    i2cBuses: { type: Number, default: 0, min: 0 },
    spiBuses: { type: Number, default: 0, min: 0 },
    uartPorts: { type: Number, default: 0, min: 0 },
    maxCurrent5vMa: { type: Number, default: null, min: 0 },
    maxCurrent3v3Ma: { type: Number, default: null, min: 0 },
    supportedVoltages: { type: [Number], default: [] }, // e.g. [3.3, 5]
  },
  { _id: false }
);

const componentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    componentRole: { type: String, enum: ['board', 'part'], required: true, index: true },
    description: { type: String, default: '', maxlength: 2000 },
    datasheetUrl: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    isMainsVoltage: { type: Boolean, default: false },
    isLithiumBattery: { type: Boolean, default: false },
    specs: { type: specsSchema, default: () => ({}) },
    boardSpecs: { type: boardSpecsSchema, default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

componentSchema.index({ name: 'text', description: 'text', category: 'text' });

module.exports = mongoose.model('Component', componentSchema);
