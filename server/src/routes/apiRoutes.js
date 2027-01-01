const express = require('express');
const mongoose = require('mongoose');
const ctrl = require('../controllers/apiController');
const { authenticate, optionalAuth, requireAdmin } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { uploadMiddleware } = require('../config/upload');
const v = require('../validators');

const router = express.Router();

// Health check (checks live MongoDB connectivity for Render/Railway/uptime monitors)
router.get('/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const dbStateMap = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    service: 'CircuitSathi API',
    version: '1.1.0',
    db: dbStateMap[mongoose.connection.readyState] || 'unknown',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Public settings subset for policy display
router.get('/settings/public', ctrl.adminGetSettings);

// Auth
router.use('/auth', require('./authRoutes'));

// Components
router.get('/components', ctrl.listComponents);
router.post('/components/requests', authenticate, validate(v.componentRequestSchema), ctrl.createComponentRequest);
router.get('/components/:idOrSlug', ctrl.getComponent);

// Listings
router.get('/listings', ctrl.searchListings);
router.get('/listings/mine', authenticate, ctrl.getMyListings);
router.get('/listings/:id/recommendations', ctrl.getRecommendations);
router.get('/listings/:id/availability', ctrl.getAvailability);
router.get('/listings/:id', optionalAuth, ctrl.getListing);
router.post('/listings', authenticate, validate(v.createListingSchema), ctrl.createListing);
router.patch('/listings/:id', authenticate, validate(v.updateListingSchema), ctrl.updateListing);
router.patch('/listings/:id/pause', authenticate, ctrl.togglePauseListing);
router.delete('/listings/:id', authenticate, ctrl.deleteListing);

// Kits & Compatibility Engine
router.post('/kits/check-compatibility', validate(v.kitCheckSchema), ctrl.checkCompatibility);
router.get('/kits', authenticate, ctrl.listKits);
router.post('/kits', authenticate, validate(v.saveKitSchema), ctrl.createKit);
router.get('/kits/:id', authenticate, ctrl.getKit);
router.patch('/kits/:id', authenticate, validate(v.updateKitSchema), ctrl.updateKit);
router.delete('/kits/:id', authenticate, ctrl.deleteKit);
router.post('/kits/:id/resolve-listings', authenticate, ctrl.resolveKitListings);
router.post('/kits/:id/add-to-cart', authenticate, validate(v.kitAddToCartSchema), ctrl.addKitToCart);

// Cart
router.get('/cart', authenticate, ctrl.getCart);
router.post('/cart/items', authenticate, validate(v.addCartItemSchema), ctrl.addCartItem);
router.patch('/cart/items/:itemId', authenticate, validate(v.updateCartItemSchema), ctrl.updateCartItem);
router.delete('/cart/items/:itemId', authenticate, ctrl.removeCartItem);
router.delete('/cart', authenticate, ctrl.clearCart);

// Orders
router.post('/orders/checkout', authenticate, validate(v.checkoutSchema), ctrl.checkout);
router.get('/orders', authenticate, ctrl.listOrders);
router.get('/orders/:id', authenticate, ctrl.getOrder);
router.patch('/orders/:id/cancel', authenticate, ctrl.cancelOrder);
router.patch('/orders/:id/accept', authenticate, ctrl.acceptOrder);
router.patch('/orders/:id/reject', authenticate, validate(v.rejectOrderSchema), ctrl.rejectOrder);
router.patch('/orders/:id/out-for-delivery', authenticate, validate(v.outForDeliverySchema), ctrl.outForDeliveryOrder);
router.patch('/orders/:id/handover', authenticate, validate(v.handoverSchema), ctrl.handoverOrder);
router.patch('/orders/:id/confirm-receipt', authenticate, ctrl.confirmReceipt);

// Rentals
router.get('/rentals', authenticate, ctrl.listRentals);
router.get('/rentals/:id', authenticate, ctrl.getRental);
router.patch('/rentals/:id/return', authenticate, validate(v.rentalReturnSchema), ctrl.returnRental);
router.patch('/rentals/:id/extend', authenticate, validate(v.extendRentalSchema), ctrl.extendRental);
router.patch('/rentals/:id/buyout', authenticate, validate(v.buyoutRentalSchema), ctrl.buyoutRental);
router.patch('/rentals/:id/inspect', authenticate, validate(v.rentalInspectSchema), ctrl.inspectRental);

// Payments
router.post('/payments/initiate', authenticate, validate(v.initiatePaymentSchema), ctrl.initiatePayment);
router.post('/payments/verify/esewa', validate(v.verifyEsewaSchema), ctrl.verifyEsewa);
router.post('/payments/verify/khalti', validate(v.verifyKhaltiSchema), ctrl.verifyKhalti);
router.get('/payments/:transactionUuid', authenticate, ctrl.getPayment);

// Reviews
router.post('/reviews', authenticate, validate(v.createReviewSchema), ctrl.createReview);
router.get('/reviews/listing/:listingId', ctrl.getListingReviews);
router.get('/reviews/seller/:sellerId', ctrl.getSellerReviews);

// Disputes
router.post('/disputes', authenticate, validate(v.createDisputeSchema), ctrl.createDispute);
router.get('/disputes/mine', authenticate, ctrl.listMyDisputes);
router.get('/disputes/:id', authenticate, ctrl.getDispute);

// Uploads
router.post('/uploads/images', authenticate, uploadMiddleware.array('images', 5), ctrl.uploadImages);

// Admin (REQ-63)
const admin = express.Router();
admin.use(authenticate, requireAdmin);
admin.get('/listings/pending', ctrl.adminPendingListings);
admin.patch('/listings/:id/moderate', validate(v.moderateListingSchema), ctrl.adminModerateListing);
admin.post('/components', validate(v.createComponentSchema), ctrl.adminCreateComponent);
admin.patch('/components/:id', ctrl.adminUpdateComponent);
admin.delete('/components/:id', ctrl.adminDeleteComponent);
admin.get('/component-requests', ctrl.adminComponentRequests);
admin.patch('/component-requests/:id', validate(v.moderateComponentRequestSchema), ctrl.adminModerateComponentRequest);
admin.get('/users', ctrl.adminListUsers);
admin.patch('/users/:id/suspend', validate(v.suspendUserSchema), ctrl.adminSuspendUser);
admin.get('/disputes', ctrl.adminListDisputes);
admin.patch('/disputes/:id/resolve', validate(v.resolveDisputeSchema), ctrl.adminResolveDispute);
admin.get('/settings', ctrl.adminGetSettings);
admin.patch('/settings', validate(v.updateSettingsSchema), ctrl.adminUpdateSettings);
admin.get('/reports/summary', ctrl.adminReportsSummary);
admin.get('/audit-logs', ctrl.adminAuditLogs);
router.use('/admin', admin);

module.exports = router;
