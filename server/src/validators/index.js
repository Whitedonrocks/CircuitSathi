const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(7).max(20),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

const resendOtpSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  purpose: z.enum(['verify_email', 'reset_password']).default('verify_email'),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  newPassword: z.string().min(8).max(128),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
});

const photoSchema = z.object({
  url: z.string().min(1).max(1000),
  publicId: z.string().max(300).nullable().optional(),
});

const componentRequestSchema = z.object({
  name: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(80),
  datasheetUrl: z.string().trim().max(500).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

const createComponentSchema = z.object({
  name: z.string().trim().min(2).max(140),
  slug: z.string().trim().toLowerCase().min(2).max(140).optional(),
  category: z.string().trim().min(2).max(80),
  componentRole: z.enum(['board', 'part']),
  description: z.string().max(2000).optional().default(''),
  datasheetUrl: z.string().max(500).optional().default(''),
  imageUrl: z.string().max(500).optional().default(''),
  isMainsVoltage: z.boolean().optional().default(false),
  isLithiumBattery: z.boolean().optional().default(false),
  specs: z
    .object({
      logicVoltage: z.number().nullable().optional(),
      logicVoltageTolerantMax: z.number().nullable().optional(),
      supplyVoltageMin: z.number().nullable().optional(),
      supplyVoltageMax: z.number().nullable().optional(),
      supplyRail: z.enum(['3.3v', '5v', 'external', 'passive']).nullable().optional(),
      interfaces: z.array(z.enum(['digital', 'analog', 'pwm', 'i2c', 'spi', 'uart', 'passive'])).optional().default([]),
      i2cAddresses: z.array(z.string()).optional().default([]),
      defaultI2cAddress: z.string().nullable().optional(),
      currentDrawMa: z.number().min(0).nullable().optional(),
      pinsRequired: z
        .object({
          digital: z.number().min(0).optional().default(0),
          analog: z.number().min(0).optional().default(0),
          pwm: z.number().min(0).optional().default(0),
          i2c: z.number().min(0).optional().default(0),
          spi: z.number().min(0).optional().default(0),
          uart: z.number().min(0).optional().default(0),
        })
        .optional()
        .default({}),
      isPassiveAccessory: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
  boardSpecs: z
    .object({
      digitalPins: z.number().min(0).default(0),
      analogPins: z.number().min(0).default(0),
      pwmPins: z.number().min(0).default(0),
      i2cBuses: z.number().min(0).default(0),
      spiBuses: z.number().min(0).default(0),
      uartPorts: z.number().min(0).default(0),
      maxCurrent5vMa: z.number().min(0).nullable().optional(),
      maxCurrent3v3Ma: z.number().min(0).nullable().optional(),
      supportedVoltages: z.array(z.number()).default([]),
    })
    .nullable()
    .optional(),
  isActive: z.boolean().optional().default(true),
});

const createListingSchema = z
  .object({
    componentId: objectId,
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(3000),
    condition: z.enum(['new', 'like_new', 'good', 'fair']),
    photos: z
      .array(photoSchema)
      .min(1, 'Please upload at least 1 clear photo of your item (REQ-5).')
      .max(5),
    listingType: z.enum(['sale', 'rent', 'both']),
    salePrice: z.number().positive().nullable().optional(),
    dailyRate: z.number().positive().nullable().optional(),
    deposit: z.number().min(0).nullable().optional(),
    maxRentalDays: z.number().int().min(1).max(180).nullable().optional(),
    totalQuantity: z.number().int().min(1).max(1000),
  })
  .superRefine((data, ctx) => {
    if (data.listingType === 'sale' || data.listingType === 'both') {
      if (data.salePrice == null || data.salePrice <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['salePrice'], message: 'salePrice is required for sale/both listings.' });
      }
    }
    if (data.listingType === 'rent' || data.listingType === 'both') {
      if (data.dailyRate == null || data.dailyRate <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['dailyRate'], message: 'dailyRate is required for rent/both listings.' });
      }
      if (data.deposit == null || data.deposit < 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['deposit'], message: 'deposit is required for rent/both listings.' });
      }
      if (data.maxRentalDays == null || data.maxRentalDays < 1) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['maxRentalDays'], message: 'maxRentalDays is required for rent/both listings.' });
      }
    }
  });

const updateListingSchema = z.object({
  componentId: objectId.optional(),
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(10).max(3000).optional(),
  condition: z.enum(['new', 'like_new', 'good', 'fair']).optional(),
  photos: z.array(photoSchema).max(5).optional(),
  listingType: z.enum(['sale', 'rent', 'both']).optional(),
  salePrice: z.number().positive().nullable().optional(),
  dailyRate: z.number().positive().nullable().optional(),
  deposit: z.number().min(0).nullable().optional(),
  maxRentalDays: z.number().int().min(1).max(180).nullable().optional(),
  totalQuantity: z.number().int().min(1).max(1000).optional(),
});

const kitCheckSchema = z.object({
  boardComponentId: objectId,
  items: z
    .array(
      z.object({
        componentId: objectId,
        quantity: z.number().int().min(1).max(20).default(1),
      })
    )
    .max(30)
    .default([]),
});

const saveKitSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().max(1000).optional().default(''),
  boardComponentId: objectId,
  items: z
    .array(
      z.object({
        componentId: objectId,
        quantity: z.number().int().min(1).max(20).default(1),
      })
    )
    .max(30)
    .default([]),
});

const updateKitSchema = saveKitSchema.partial();

const kitAddToCartSchema = z.object({
  selections: z
    .array(
      z.object({
        listingId: objectId,
        mode: z.enum(['sale', 'rent']).default('sale'),
        quantity: z.number().int().min(1).max(20).default(1),
        rentalStartDate: z.string().optional().nullable(),
        rentalEndDate: z.string().optional().nullable(),
      })
    )
    .min(1),
});

const addCartItemSchema = z.object({
  listingId: objectId,
  mode: z.enum(['sale', 'rent']),
  quantity: z.number().int().min(1).max(100).default(1),
  rentalStartDate: z.string().optional().nullable(),
  rentalEndDate: z.string().optional().nullable(),
});

const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(100).optional(),
  rentalStartDate: z.string().optional().nullable(),
  rentalEndDate: z.string().optional().nullable(),
});

const rejectOrderSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

const outForDeliverySchema = z.object({
  carrierName: z.string().trim().max(120).optional().default(''),
  riderPhone: z.string().trim().max(30).optional().default(''),
  estimatedDelivery: z.string().trim().max(120).optional().default(''),
  trackingNote: z.string().trim().max(500).optional().default(''),
});

const handoverSchema = z.object({
  notes: z.string().max(1000).optional().default(''),
  photos: z.array(photoSchema).max(5).optional().default([]),
});

const rentalReturnSchema = z.object({
  notes: z.string().max(1000).optional().default(''),
  photos: z.array(photoSchema).max(5).optional().default([]),
  returnMethod: z.enum(['in_person', 'courier', '']).optional().default('in_person'),
  returnCarrier: z.string().trim().max(120).optional().default(''),
  returnTrackingNote: z.string().trim().max(300).optional().default(''),
});

const extendRentalSchema = z.object({
  newDueDate: z.string().min(8),
  paymentMethod: z.enum(['esewa', 'khalti', 'cod']).default('cod'),
});

const buyoutRentalSchema = z.object({
  paymentMethod: z.enum(['esewa', 'khalti', 'cod']).default('cod'),
});

const rentalInspectSchema = z.object({
  passed: z.boolean(),
  notes: z.string().max(1000).optional().default(''),
  photos: z.array(photoSchema).max(5).optional().default([]),
  damageDescription: z.string().max(2000).optional(),
});

const deliveryAddressSchema = z.object({
  recipientName: z.string().trim().min(2, 'Recipient name is required').max(120),
  phone: z.string().trim().min(7, 'Contact phone is required').max(25),
  addressLine: z.string().trim().min(4, 'Delivery place / street address is required').max(250),
  city: z.string().trim().min(2, 'City is required').max(80),
  landmark: z.string().trim().max(160).optional().default(''),
  notes: z.string().trim().max(300).optional().default(''),
});

const checkoutSchema = z
  .object({
    deliveryAddress: deliveryAddressSchema.optional(),
  })
  .optional()
  .default({});

const initiatePaymentSchema = z.object({
  checkoutGroupId: z.string().min(4).max(120),
  gateway: z.enum(['esewa', 'khalti', 'cod']).default('esewa'),
  deliveryAddress: deliveryAddressSchema.optional(),
});

const verifyEsewaSchema = z.object({
  data: z.string().min(10),
});

const verifyKhaltiSchema = z.object({
  pidx: z.string().min(3),
  transactionUuid: z.string().optional(),
});

const createReviewSchema = z.object({
  orderId: objectId,
  orderItemId: objectId,
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(''),
});

const createDisputeSchema = z.object({
  orderId: objectId,
  reason: z.enum(['wrong_item', 'faulty', 'damaged', 'not_received', 'unreturned_lost', 'other']),
  description: z.string().trim().min(10).max(2000),
  evidencePhotos: z.array(photoSchema).max(5).optional().default([]),
});

const moderateListingSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  reason: z.string().max(500).optional().default(''),
});

const moderateComponentRequestSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  adminNote: z.string().max(500).optional().default(''),
  componentData: createComponentSchema.optional(),
});

const suspendUserSchema = z.object({
  suspended: z.boolean(),
  reason: z.string().max(500).optional().default(''),
});

const resolveDisputeSchema = z.object({
  outcome: z.enum(['release_to_seller', 'partial_refund', 'full_refund', 'forfeit_deposit']),
  refundAmount: z.number().min(0).optional().default(0),
  depositDeduction: z.number().min(0).optional().default(0),
  suspendUser: z.boolean().optional().default(false),
  adminNote: z.string().trim().min(3).max(1000),
});

const updateSettingsSchema = z.object({
  commissionRatePercent: z.number().min(0).max(20).optional(),
  lateFeeMultiplier: z.number().min(0).max(10).optional(),
  maxLateFeePercentOfDeposit: z.number().min(0).max(100).optional(),
  disputeWindowDays: z.number().int().min(1).max(30).optional(),
  reservationTimeoutMinutes: z.number().int().min(5).max(60).optional(),
  sellerAcceptTimeoutHours: z.number().int().min(1).max(168).optional(),
  lostItemGraceDays: z.number().int().min(1).max(60).optional(),
});

module.exports = {
  objectId,
  registerSchema,
  verifyOtpSchema,
  resendOtpSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  componentRequestSchema,
  createComponentSchema,
  createListingSchema,
  updateListingSchema,
  kitCheckSchema,
  saveKitSchema,
  updateKitSchema,
  kitAddToCartSchema,
  addCartItemSchema,
  updateCartItemSchema,
  rejectOrderSchema,
  outForDeliverySchema,
  handoverSchema,
  rentalReturnSchema,
  extendRentalSchema,
  buyoutRentalSchema,
  rentalInspectSchema,
  deliveryAddressSchema,
  checkoutSchema,
  initiatePaymentSchema,
  verifyEsewaSchema,
  verifyKhaltiSchema,
  createReviewSchema,
  createDisputeSchema,
  moderateListingSchema,
  moderateComponentRequestSchema,
  suspendUserSchema,
  resolveDisputeSchema,
  updateSettingsSchema,
};
