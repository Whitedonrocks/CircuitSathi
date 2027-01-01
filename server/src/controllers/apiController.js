const asyncHandler = require('../utils/asyncHandler');
const componentService = require('../services/componentService');
const listingService = require('../services/listingService');
const recommendationService = require('../services/recommendationService');
const kitService = require('../services/kitService');
const cartService = require('../services/cartService');
const orderService = require('../services/orderService');
const rentalService = require('../services/rentalService');
const paymentService = require('../services/paymentService');
const reviewService = require('../services/reviewService');
const disputeService = require('../services/disputeService');
const adminService = require('../services/adminService');
const { storeImages } = require('../config/upload');

module.exports = {
  // Components
  listComponents: asyncHandler(async (req, res) => {
    const items = await componentService.listComponents(req.query);
    res.json({ success: true, data: items });
  }),
  getComponent: asyncHandler(async (req, res) => {
    const item = await componentService.getComponentByIdOrSlug(req.params.idOrSlug);
    res.json({ success: true, data: item });
  }),
  createComponentRequest: asyncHandler(async (req, res) => {
    const doc = await componentService.createComponentRequest(req.user._id, req.body);
    res.status(201).json({ success: true, data: doc });
  }),

  // Listings
  searchListings: asyncHandler(async (req, res) => {
    const result = await listingService.searchListings(req.query);
    res.json({ success: true, data: result.items, pagination: result.pagination });
  }),
  getMyListings: asyncHandler(async (req, res) => {
    const items = await listingService.getMyListings(req.user._id);
    res.json({ success: true, data: items });
  }),
  getListing: asyncHandler(async (req, res) => {
    const item = await listingService.getListingById(req.params.id, req.user);
    res.json({ success: true, data: item });
  }),
  getRecommendations: asyncHandler(async (req, res) => {
    const limit = Math.min(12, Math.max(1, Number(req.query.limit || 6)));
    const items = await recommendationService.getRecommendationsForListing(req.params.id, limit);
    res.json({ success: true, data: items });
  }),
  getAvailability: asyncHandler(async (req, res) => {
    const data = await listingService.getListingAvailability(
      req.params.id,
      req.query.startDate,
      req.query.endDate
    );
    res.json({ success: true, data });
  }),
  createListing: asyncHandler(async (req, res) => {
    const { listing, warnings } = await listingService.createListing(req.user._id, req.body);
    res.status(201).json({
      success: true,
      message: 'Listing submitted and pending admin approval.',
      data: listing,
      warnings,
    });
  }),
  updateListing: asyncHandler(async (req, res) => {
    const { listing, resetToPending } = await listingService.updateListing(
      req.params.id,
      req.user._id,
      req.body
    );
    res.json({
      success: true,
      message: resetToPending
        ? 'Substantive changes saved; listing has been moved to pending for re-approval.'
        : 'Listing updated.',
      data: listing,
      resetToPending,
    });
  }),
  togglePauseListing: asyncHandler(async (req, res) => {
    const listing = await listingService.togglePauseListing(req.params.id, req.user._id);
    res.json({ success: true, data: listing });
  }),
  deleteListing: asyncHandler(async (req, res) => {
    const result = await listingService.deleteListing(req.params.id, req.user._id);
    res.json({ success: true, data: result });
  }),

  // Kits
  checkCompatibility: asyncHandler(async (req, res) => {
    const result = await kitService.checkCompatibilityStateless(req.body);
    res.json({ success: true, data: result });
  }),
  listKits: asyncHandler(async (req, res) => {
    const kits = await kitService.listMyKits(req.user._id);
    res.json({ success: true, data: kits });
  }),
  createKit: asyncHandler(async (req, res) => {
    const result = await kitService.createKit(req.user._id, req.body);
    res.status(201).json({ success: true, data: result });
  }),
  getKit: asyncHandler(async (req, res) => {
    const result = await kitService.getKitById(req.params.id, req.user._id);
    res.json({ success: true, data: result });
  }),
  updateKit: asyncHandler(async (req, res) => {
    const result = await kitService.updateKit(req.params.id, req.user._id, req.body);
    res.json({ success: true, data: result });
  }),
  deleteKit: asyncHandler(async (req, res) => {
    const result = await kitService.deleteKit(req.params.id, req.user._id);
    res.json({ success: true, data: result });
  }),
  resolveKitListings: asyncHandler(async (req, res) => {
    const result = await kitService.resolveKitListings(req.params.id, req.user._id);
    res.json({ success: true, data: result });
  }),
  addKitToCart: asyncHandler(async (req, res) => {
    const result = await kitService.addKitToCart(req.params.id, req.user._id, req.body.selections);
    res.json({ success: true, data: result });
  }),

  // Cart
  getCart: asyncHandler(async (req, res) => {
    const cart = await cartService.enrichCart(req.user._id);
    res.json({ success: true, data: cart });
  }),
  addCartItem: asyncHandler(async (req, res) => {
    const cart = await cartService.addItem(req.user._id, req.body);
    res.status(201).json({ success: true, data: cart });
  }),
  updateCartItem: asyncHandler(async (req, res) => {
    const cart = await cartService.updateItem(req.user._id, req.params.itemId, req.body);
    res.json({ success: true, data: cart });
  }),
  removeCartItem: asyncHandler(async (req, res) => {
    const cart = await cartService.removeItem(req.user._id, req.params.itemId);
    res.json({ success: true, data: cart });
  }),
  clearCart: asyncHandler(async (req, res) => {
    const cart = await cartService.clearCart(req.user._id);
    res.json({ success: true, data: cart });
  }),

  // Orders
  checkout: asyncHandler(async (req, res) => {
    const result = await orderService.checkout(req.user._id, {
      deliveryAddress: req.body?.deliveryAddress,
    });
    res.status(201).json({ success: true, data: result });
  }),
  listOrders: asyncHandler(async (req, res) => {
    const orders = await orderService.listOrders(req.user._id, req.query);
    res.json({ success: true, data: orders });
  }),
  getOrder: asyncHandler(async (req, res) => {
    const data = await orderService.getOrderById(req.params.id, req.user);
    res.json({ success: true, data });
  }),
  cancelOrder: asyncHandler(async (req, res) => {
    const order = await orderService.cancelPendingOrder(req.params.id, req.user._id);
    res.json({ success: true, data: order });
  }),
  acceptOrder: asyncHandler(async (req, res) => {
    const order = await orderService.acceptOrder(req.params.id, req.user._id);
    res.json({ success: true, data: order });
  }),
  rejectOrder: asyncHandler(async (req, res) => {
    const order = await orderService.rejectOrder(req.params.id, req.user._id, req.body.reason);
    res.json({ success: true, data: order });
  }),
  outForDeliveryOrder: asyncHandler(async (req, res) => {
    const order = await orderService.markOutForDelivery(req.params.id, req.user._id, req.body);
    res.json({ success: true, data: order });
  }),
  handoverOrder: asyncHandler(async (req, res) => {
    const order = await orderService.confirmHandover(req.params.id, req.user._id, req.body);
    res.json({ success: true, data: order });
  }),
  confirmReceipt: asyncHandler(async (req, res) => {
    const order = await orderService.confirmReceipt(req.params.id, req.user._id);
    res.json({ success: true, data: order });
  }),

  // Rentals
  listRentals: asyncHandler(async (req, res) => {
    const rentals = await rentalService.listRentals(req.user._id, req.query);
    res.json({ success: true, data: rentals });
  }),
  getRental: asyncHandler(async (req, res) => {
    const rental = await rentalService.getRentalById(req.params.id, req.user);
    res.json({ success: true, data: rental });
  }),
  returnRental: asyncHandler(async (req, res) => {
    const rental = await rentalService.submitReturn(req.params.id, req.user._id, req.body);
    res.json({ success: true, data: rental });
  }),
  extendRental: asyncHandler(async (req, res) => {
    const result = await rentalService.extendRental(req.params.id, req.user._id, req.body);
    res.json({ success: true, data: result });
  }),
  buyoutRental: asyncHandler(async (req, res) => {
    const result = await rentalService.buyoutRental(req.params.id, req.user._id, req.body);
    res.json({ success: true, data: result });
  }),
  inspectRental: asyncHandler(async (req, res) => {
    const result = await rentalService.inspectReturn(req.params.id, req.user._id, req.body);
    res.json({ success: true, data: result });
  }),

  // Payments
  initiatePayment: asyncHandler(async (req, res) => {
    const result = await paymentService.initiatePayment(req.user._id, req.body);
    res.status(201).json({ success: true, data: result });
  }),
  verifyEsewa: asyncHandler(async (req, res) => {
    const result = await paymentService.verifyEsewaCallback(req.body.data);
    res.json({ success: true, data: result });
  }),
  verifyKhalti: asyncHandler(async (req, res) => {
    const result = await paymentService.verifyKhaltiCallback(req.body);
    res.json({ success: true, data: result });
  }),
  getPayment: asyncHandler(async (req, res) => {
    const payment = await paymentService.getPaymentByUuid(req.params.transactionUuid, req.user);
    res.json({ success: true, data: payment });
  }),

  // Reviews
  createReview: asyncHandler(async (req, res) => {
    const review = await reviewService.createReview(req.user._id, req.body);
    res.status(201).json({ success: true, data: review });
  }),
  getListingReviews: asyncHandler(async (req, res) => {
    const reviews = await reviewService.getListingReviews(req.params.listingId);
    res.json({ success: true, data: reviews });
  }),
  getSellerReviews: asyncHandler(async (req, res) => {
    const reviews = await reviewService.getSellerReviews(req.params.sellerId);
    res.json({ success: true, data: reviews });
  }),

  // Disputes
  createDispute: asyncHandler(async (req, res) => {
    const dispute = await disputeService.createDispute(req.user._id, req.body);
    res.status(201).json({ success: true, data: dispute });
  }),
  listMyDisputes: asyncHandler(async (req, res) => {
    const disputes = await disputeService.listMyDisputes(req.user._id);
    res.json({ success: true, data: disputes });
  }),
  getDispute: asyncHandler(async (req, res) => {
    const dispute = await disputeService.getDisputeById(req.params.id, req.user);
    res.json({ success: true, data: dispute });
  }),

  // Admin
  adminPendingListings: asyncHandler(async (_req, res) => {
    const data = await adminService.getPendingListings();
    res.json({ success: true, data });
  }),
  adminModerateListing: asyncHandler(async (req, res) => {
    const data = await adminService.moderateListing(req.user._id, req.params.id, req.body);
    res.json({ success: true, data });
  }),
  adminCreateComponent: asyncHandler(async (req, res) => {
    const data = await adminService.createComponent(req.user._id, req.body);
    res.status(201).json({ success: true, data });
  }),
  adminUpdateComponent: asyncHandler(async (req, res) => {
    const data = await adminService.updateComponent(req.user._id, req.params.id, req.body);
    res.json({ success: true, data });
  }),
  adminDeleteComponent: asyncHandler(async (req, res) => {
    const data = await adminService.deleteComponent(req.user._id, req.params.id);
    res.json({ success: true, data });
  }),
  adminComponentRequests: asyncHandler(async (_req, res) => {
    const data = await adminService.getComponentRequests();
    res.json({ success: true, data });
  }),
  adminModerateComponentRequest: asyncHandler(async (req, res) => {
    const data = await adminService.moderateComponentRequest(req.user._id, req.params.id, req.body);
    res.json({ success: true, data });
  }),
  adminListUsers: asyncHandler(async (req, res) => {
    const data = await adminService.listUsers(req.query);
    res.json({ success: true, data });
  }),
  adminSuspendUser: asyncHandler(async (req, res) => {
    const data = await adminService.setUserSuspension(req.user._id, req.params.id, req.body);
    res.json({ success: true, data });
  }),
  adminListDisputes: asyncHandler(async (req, res) => {
    const data = await adminService.listAllDisputes(req.query);
    res.json({ success: true, data });
  }),
  adminResolveDispute: asyncHandler(async (req, res) => {
    const data = await adminService.resolveDispute(req.user._id, req.params.id, req.body);
    res.json({ success: true, data });
  }),
  adminGetSettings: asyncHandler(async (_req, res) => {
    const data = await adminService.getSettings();
    res.json({ success: true, data });
  }),
  adminUpdateSettings: asyncHandler(async (req, res) => {
    const data = await adminService.updateSettings(req.user._id, req.body);
    res.json({ success: true, data });
  }),
  adminReportsSummary: asyncHandler(async (_req, res) => {
    const data = await adminService.getReportsSummary();
    res.json({ success: true, data });
  }),
  adminAuditLogs: asyncHandler(async (req, res) => {
    const data = await adminService.getAuditLogs(req.query.limit);
    res.json({ success: true, data });
  }),

  // Uploads
  uploadImages: asyncHandler(async (req, res) => {
    const uploaded = await storeImages(req.files || []);
    res.status(201).json({ success: true, data: uploaded });
  }),
};
