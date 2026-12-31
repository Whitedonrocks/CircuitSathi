const mongoose = require('mongoose');
const { Review, Order, Listing, User } = require('../models');
const ApiError = require('../utils/ApiError');

async function recalculateRatings(listingId, sellerId) {
  const [listingAgg, sellerAgg] = await Promise.all([
    Review.aggregate([
      { $match: { listingId: new mongoose.Types.ObjectId(String(listingId)) } },
      { $group: { _id: '$listingId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
    Review.aggregate([
      { $match: { sellerId: new mongoose.Types.ObjectId(String(sellerId)) } },
      { $group: { _id: '$sellerId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
  ]);

  const lStats = listingAgg[0] || { avg: 0, count: 0 };
  const sStats = sellerAgg[0] || { avg: 0, count: 0 };

  await Promise.all([
    Listing.findByIdAndUpdate(listingId, {
      avgRating: Math.round(lStats.avg * 100) / 100,
      reviewCount: lStats.count,
    }),
    User.findByIdAndUpdate(sellerId, {
      'sellerStats.avgRating': Math.round(sStats.avg * 100) / 100,
      'sellerStats.reviewCount': sStats.count,
    }),
  ]);
}

async function createReview(buyerId, { orderId, orderItemId, rating, comment = '' }) {
  const order = await Order.findOne({ _id: orderId, buyerId, deletedAt: null });
  if (!order) throw new ApiError(404, 'Order not found.');
  if (order.status !== 'completed') {
    throw new ApiError(400, 'You can only review items from completed orders (REQ-40).');
  }

  const orderItem = order.items.id(orderItemId);
  if (!orderItem) {
    throw new ApiError(404, 'Order item not found.');
  }

  const existing = await Review.findOne({ buyerId, orderItemId });
  if (existing) {
    throw new ApiError(409, 'You have already reviewed this order item (REQ-40).');
  }

  const review = await Review.create({
    orderId: order._id,
    orderItemId: orderItem._id,
    listingId: orderItem.listingId,
    sellerId: order.sellerId,
    buyerId,
    rating,
    comment,
  });

  await recalculateRatings(orderItem.listingId, order.sellerId);
  return review;
}

async function getListingReviews(listingId) {
  return Review.find({ listingId })
    .populate('buyerId', 'name')
    .sort({ createdAt: -1 })
    .lean();
}

async function getSellerReviews(sellerId) {
  return Review.find({ sellerId })
    .populate('buyerId', 'name')
    .populate('listingId', 'title')
    .sort({ createdAt: -1 })
    .lean();
}

module.exports = {
  createReview,
  getListingReviews,
  getSellerReviews,
};
