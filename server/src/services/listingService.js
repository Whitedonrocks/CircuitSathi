const { Listing, Component, Order, Rental } = require('../models');
const ApiError = require('../utils/ApiError');
const { checkListingSafety } = require('../utils/safetyCheck');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { getOverlappingBookedQty, getBookedIntervals, BLOCKING_RENTAL_STATUSES } = require('./rentalAvailability');

const SUBSTANTIVE_FIELDS = [
  'componentId',
  'title',
  'description',
  'condition',
  'photos',
  'listingType',
  'salePrice',
  'dailyRate',
  'deposit',
  'maxRentalDays',
];

async function searchListings(query = {}) {
  const { page, limit, skip } = parsePagination(query, 12, 60);
  const filter = {
    status: 'approved',
    availableQuantity: { $gt: 0 },
    deletedAt: null,
  };

  if (query.type && ['sale', 'rent', 'both'].includes(query.type)) {
    if (query.type === 'sale') filter.listingType = { $in: ['sale', 'both'] };
    else if (query.type === 'rent') filter.listingType = { $in: ['rent', 'both'] };
    else filter.listingType = 'both';
  }

  if (query.condition && ['new', 'like_new', 'good', 'fair'].includes(query.condition)) {
    filter.condition = query.condition;
  }

  // Price filter (applies to salePrice or dailyRate depending on requested type)
  const minPrice = query.minPrice != null && query.minPrice !== '' ? Number(query.minPrice) : null;
  const maxPrice = query.maxPrice != null && query.maxPrice !== '' ? Number(query.maxPrice) : null;
  if (minPrice != null || maxPrice != null) {
    const priceCond = {};
    if (minPrice != null && !Number.isNaN(minPrice)) priceCond.$gte = minPrice;
    if (maxPrice != null && !Number.isNaN(maxPrice)) priceCond.$lte = maxPrice;
    if (Object.keys(priceCond).length > 0) {
      if (query.type === 'rent') {
        filter.dailyRate = priceCond;
      } else {
        filter.$or = [{ salePrice: priceCond }, { dailyRate: priceCond }];
      }
    }
  }

  // Component-level filters (category, logicVoltage, interface)
  const compFilter = {};
  if (query.category) compFilter.category = String(query.category);
  if (query.logicVoltage != null && query.logicVoltage !== '') {
    const lv = Number(query.logicVoltage);
    if (!Number.isNaN(lv)) compFilter['specs.logicVoltage'] = lv;
  }
  if (query.interface) {
    compFilter['specs.interfaces'] = String(query.interface).toLowerCase();
  }
  if (Object.keys(compFilter).length > 0) {
    const matchingComps = await Component.find(compFilter).select('_id').lean();
    filter.componentId = { $in: matchingComps.map((c) => c._id) };
  }

  if (query.q && String(query.q).trim()) {
    const escaped = String(query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const matchingComps = await Component.find({
      $or: [{ name: regex }, { category: regex }],
    })
      .select('_id')
      .lean();
    const searchOr = [{ title: regex }, { description: regex }];
    if (matchingComps.length > 0) {
      searchOr.push({ componentId: { $in: matchingComps.map((c) => c._id) } });
    }
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  let sort = { createdAt: -1 };
  switch (query.sort) {
    case 'price_asc':
      sort = { salePrice: 1, dailyRate: 1 };
      break;
    case 'price_desc':
      sort = { salePrice: -1, dailyRate: -1 };
      break;
    case 'rating':
      sort = { avgRating: -1, reviewCount: -1, createdAt: -1 };
      break;
    case 'newest':
    default:
      sort = { createdAt: -1 };
      break;
  }

  const [items, total] = await Promise.all([
    Listing.find(filter)
      .populate('componentId')
      .populate('sellerId', 'name sellerStats')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Listing.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getMyListings(sellerId) {
  return Listing.find({ sellerId, deletedAt: null })
    .populate('componentId')
    .sort({ createdAt: -1 })
    .lean();
}

async function getListingById(listingId, viewer = null) {
  const listing = await Listing.findOne({ _id: listingId, deletedAt: null })
    .populate('componentId')
    .populate('sellerId', 'name sellerStats createdAt')
    .lean();
  if (!listing) throw new ApiError(404, 'Listing not found.');

  if (listing.status !== 'approved') {
    const isOwner = viewer && String(viewer._id) === String(listing.sellerId?._id || listing.sellerId);
    const isAdmin = viewer && viewer.role === 'admin';
    if (!isOwner && !isAdmin) {
      throw new ApiError(404, 'Listing not found.');
    }
  }
  return listing;
}

async function getListingAvailability(listingId, startDate, endDate) {
  const listing = await Listing.findOne({ _id: listingId, deletedAt: null }).lean();
  if (!listing) throw new ApiError(404, 'Listing not found.');

  const intervals = await getBookedIntervals(listingId);
  let remainingForWindow = listing.availableQuantity;
  let bookedForWindow = 0;

  if (startDate && endDate) {
    bookedForWindow = await getOverlappingBookedQty(listingId, startDate, endDate);
    remainingForWindow = Math.max(0, listing.availableQuantity - bookedForWindow);
  }

  return {
    listingId: listing._id,
    totalQuantity: listing.totalQuantity,
    availableQuantity: listing.availableQuantity,
    bookedForWindow,
    remainingForWindow,
    bookedIntervals: intervals,
  };
}

async function createListing(sellerId, payload) {
  const component = await Component.findById(payload.componentId);
  if (!component) throw new ApiError(404, 'Selected component not found in catalog.');

  const safety = checkListingSafety({
    title: payload.title,
    description: payload.description,
    condition: payload.condition,
    component,
  });
  if (!safety.allowed) {
    throw new ApiError(400, safety.reason);
  }
  if (!component.isActive) {
    throw new ApiError(400, 'This component is currently inactive and cannot be listed.');
  }

  const listing = await Listing.create({
    sellerId,
    componentId: component._id,
    title: payload.title,
    description: payload.description,
    condition: payload.condition,
    photos: payload.photos || [],
    listingType: payload.listingType,
    salePrice: payload.listingType === 'rent' ? null : payload.salePrice,
    dailyRate: payload.listingType === 'sale' ? null : payload.dailyRate,
    deposit: payload.listingType === 'sale' ? null : payload.deposit,
    maxRentalDays: payload.listingType === 'sale' ? null : payload.maxRentalDays,
    totalQuantity: payload.totalQuantity,
    availableQuantity: payload.totalQuantity,
    status: 'pending', // REQ-8: hidden until admin approves
  });

  return { listing, warnings: safety.warnings || [] };
}

async function hasActiveOrdersOrRentals(listingId) {
  const [activeOrder, activeRental] = await Promise.all([
    Order.exists({
      'items.listingId': listingId,
      status: { $in: ['pending_payment', 'paid_held', 'accepted', 'handed_over', 'rented', 'returned', 'disputed'] },
      deletedAt: null,
    }),
    Rental.exists({
      listingId,
      status: { $in: BLOCKING_RENTAL_STATUSES },
      deletedAt: null,
    }),
  ]);
  return Boolean(activeOrder || activeRental);
}

async function updateListing(listingId, sellerId, payload) {
  const listing = await Listing.findOne({ _id: listingId, sellerId, deletedAt: null });
  if (!listing) throw new ApiError(404, 'Listing not found.');

  let component = await Component.findById(payload.componentId || listing.componentId);
  if (!component) throw new ApiError(404, 'Component not found.');

  const safety = checkListingSafety({
    title: payload.title ?? listing.title,
    description: payload.description ?? listing.description,
    condition: payload.condition ?? listing.condition,
    component,
  });
  if (!safety.allowed) {
    throw new ApiError(400, safety.reason);
  }

  let substantiveChanged = false;
  for (const field of SUBSTANTIVE_FIELDS) {
    if (payload[field] !== undefined) {
      const oldVal = JSON.stringify(listing[field]);
      const newVal = JSON.stringify(payload[field]);
      if (oldVal !== newVal) {
        substantiveChanged = true;
      }
      listing[field] = payload[field];
    }
  }

  // Validate required prices for resulting listingType
  if ((listing.listingType === 'sale' || listing.listingType === 'both') && !listing.salePrice) {
    throw new ApiError(400, 'salePrice is required for sale or both listing types.');
  }
  if ((listing.listingType === 'rent' || listing.listingType === 'both') && (!listing.dailyRate || listing.deposit == null || !listing.maxRentalDays)) {
    throw new ApiError(400, 'dailyRate, deposit, and maxRentalDays are required for rent or both listing types.');
  }

  // Quantity update adjusts availableQuantity proportionally without resetting approval
  if (payload.totalQuantity !== undefined) {
    const reserved = listing.totalQuantity - listing.availableQuantity;
    if (payload.totalQuantity < reserved) {
      throw new ApiError(409, `Cannot reduce total quantity below ${reserved} unit(s) currently reserved/sold.`);
    }
    listing.availableQuantity = payload.totalQuantity - reserved;
    listing.totalQuantity = payload.totalQuantity;
  }

  // SRS v1.1 rule: substantive edits to approved listings reset status to 'pending'
  if (substantiveChanged && listing.status === 'approved') {
    listing.status = 'pending';
    listing.rejectionReason = null;
  }

  await listing.save();
  return { listing, resetToPending: substantiveChanged };
}

async function togglePauseListing(listingId, sellerId) {
  const listing = await Listing.findOne({ _id: listingId, sellerId, deletedAt: null });
  if (!listing) throw new ApiError(404, 'Listing not found.');

  if (listing.status === 'approved') {
    listing.status = 'paused';
  } else if (listing.status === 'paused') {
    listing.status = 'approved';
  } else {
    throw new ApiError(400, 'Only approved or paused listings can be toggled.');
  }
  await listing.save();
  return listing;
}

async function deleteListing(listingId, sellerId) {
  const listing = await Listing.findOne({ _id: listingId, sellerId, deletedAt: null });
  if (!listing) throw new ApiError(404, 'Listing not found.');

  if (await hasActiveOrdersOrRentals(listingId)) {
    throw new ApiError(409, 'Cannot remove listing with active orders or rentals (REQ-7). Pause it instead.');
  }

  listing.deletedAt = new Date();
  listing.status = 'paused';
  await listing.save();
  return { deleted: true };
}

module.exports = {
  searchListings,
  getMyListings,
  getListingById,
  getListingAvailability,
  createListing,
  updateListing,
  togglePauseListing,
  deleteListing,
};
