const { Cart, Listing } = require('../models');
const ApiError = require('../utils/ApiError');
const { calculateRentalPricing, startOfUtcDay } = require('./rentalMath');
const { getOverlappingBookedQty } = require('./rentalAvailability');

async function getOrCreateCart(userId) {
  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = await Cart.create({ userId, items: [] });
  }
  return cart;
}

async function enrichCart(userId) {
  const cart = await Cart.findOne({ userId })
    .populate({
      path: 'items.listingId',
      populate: [
        { path: 'componentId', select: 'name slug category specs imageUrl' },
        { path: 'sellerId', select: 'name sellerStats' },
      ],
    })
    .lean();

  if (!cart) {
    return { items: [], totals: { saleSubtotal: 0, rentalSubtotal: 0, depositTotal: 0, grandTotal: 0 } };
  }

  let saleSubtotal = 0;
  let rentalSubtotal = 0;
  let depositTotal = 0;
  const items = [];

  for (const item of cart.items) {
    const listing = item.listingId;
    if (!listing || listing.deletedAt || listing.status !== 'approved') {
      items.push({ ...item, unavailable: true, unavailableReason: 'Listing is no longer available.' });
      continue;
    }

    if (item.mode === 'sale') {
      const lineSubtotal = Number(listing.salePrice || 0) * item.quantity;
      saleSubtotal += lineSubtotal;
      items.push({
        ...item,
        unitPrice: listing.salePrice,
        lineSubtotal,
        lineDeposit: 0,
        unavailable: listing.availableQuantity < item.quantity,
        unavailableReason: listing.availableQuantity < item.quantity ? `Only ${listing.availableQuantity} in stock.` : null,
      });
    } else {
      let pricing = { rentalDays: 0, rentalFee: 0, depositTotal: 0, totalDue: 0 };
      let unavailable = false;
      let unavailableReason = null;
      if (item.rentalStartDate && item.rentalEndDate) {
        try {
          pricing = calculateRentalPricing({
            dailyRate: listing.dailyRate,
            depositPerUnit: listing.deposit,
            quantity: item.quantity,
            startDate: item.rentalStartDate,
            endDate: item.rentalEndDate,
          });
        } catch (err) {
          unavailable = true;
          unavailableReason = err.message;
        }
      }
      rentalSubtotal += pricing.rentalFee;
      depositTotal += pricing.depositTotal;
      items.push({
        ...item,
        dailyRate: listing.dailyRate,
        depositPerUnit: listing.deposit,
        rentalDays: pricing.rentalDays,
        lineSubtotal: pricing.rentalFee,
        lineDeposit: pricing.depositTotal,
        unavailable,
        unavailableReason,
      });
    }
  }

  return {
    _id: cart._id,
    items,
    totals: {
      saleSubtotal,
      rentalSubtotal,
      depositTotal,
      grandTotal: saleSubtotal + rentalSubtotal + depositTotal,
    },
  };
}

async function validateListingForCart(userId, listing, { mode, quantity, rentalStartDate, rentalEndDate }) {
  if (!listing || listing.deletedAt || listing.status !== 'approved') {
    throw new ApiError(404, 'Listing is not available.');
  }
  if (String(listing.sellerId) === String(userId)) {
    throw new ApiError(403, 'You cannot buy or rent your own listing (REQ-60).');
  }
  if (mode === 'sale') {
    if (listing.listingType !== 'sale' && listing.listingType !== 'both') {
      throw new ApiError(400, 'This listing is not available for purchase.');
    }
    if (listing.availableQuantity < quantity) {
      throw new ApiError(409, `Only ${listing.availableQuantity} unit(s) currently available.`);
    }
  } else {
    if (listing.listingType !== 'rent' && listing.listingType !== 'both') {
      throw new ApiError(400, 'This listing is not available for rent.');
    }
    if (!rentalStartDate || !rentalEndDate) {
      throw new ApiError(400, 'rentalStartDate and rentalEndDate are required for rentals.');
    }
    const today = startOfUtcDay(new Date());
    const start = startOfUtcDay(rentalStartDate);
    if (start < today) {
      throw new ApiError(400, 'Rental start date cannot be in the past.');
    }
    let pricing;
    try {
      pricing = calculateRentalPricing({
        dailyRate: listing.dailyRate,
        depositPerUnit: listing.deposit,
        quantity,
        startDate: rentalStartDate,
        endDate: rentalEndDate,
      });
    } catch (err) {
      throw new ApiError(400, err.message);
    }
    if (listing.maxRentalDays && pricing.rentalDays > listing.maxRentalDays) {
      throw new ApiError(400, `Maximum rental duration for this listing is ${listing.maxRentalDays} day(s).`);
    }
    const overlapping = await getOverlappingBookedQty(listing._id, rentalStartDate, rentalEndDate);
    if (overlapping + quantity > listing.availableQuantity) {
      throw new ApiError(409, 'Requested rental dates overlap with existing bookings.');
    }
  }
}

async function addItem(userId, payload) {
  const listing = await Listing.findById(payload.listingId);
  await validateListingForCart(userId, listing, payload);

  const cart = await getOrCreateCart(userId);
  const startStr = payload.rentalStartDate ? startOfUtcDay(payload.rentalStartDate).toISOString() : null;
  const endStr = payload.rentalEndDate ? startOfUtcDay(payload.rentalEndDate).toISOString() : null;

  const existing = cart.items.find(
    (i) =>
      String(i.listingId) === String(payload.listingId) &&
      i.mode === payload.mode &&
      (i.rentalStartDate ? startOfUtcDay(i.rentalStartDate).toISOString() : null) === startStr &&
      (i.rentalEndDate ? startOfUtcDay(i.rentalEndDate).toISOString() : null) === endStr
  );

  if (existing) {
    const newQty = existing.quantity + payload.quantity;
    await validateListingForCart(userId, listing, { ...payload, quantity: newQty });
    existing.quantity = newQty;
  } else {
    cart.items.push({
      listingId: listing._id,
      mode: payload.mode,
      quantity: payload.quantity,
      rentalStartDate: startStr ? new Date(startStr) : null,
      rentalEndDate: endStr ? new Date(endStr) : null,
    });
  }

  await cart.save();
  return enrichCart(userId);
}

async function updateItem(userId, itemId, payload) {
  const cart = await getOrCreateCart(userId);
  const item = cart.items.id(itemId);
  if (!item) throw new ApiError(404, 'Cart item not found.');

  const listing = await Listing.findById(item.listingId);
  const nextQty = payload.quantity ?? item.quantity;
  const nextStart = payload.rentalStartDate !== undefined ? payload.rentalStartDate : item.rentalStartDate;
  const nextEnd = payload.rentalEndDate !== undefined ? payload.rentalEndDate : item.rentalEndDate;

  await validateListingForCart(userId, listing, {
    mode: item.mode,
    quantity: nextQty,
    rentalStartDate: nextStart,
    rentalEndDate: nextEnd,
  });

  item.quantity = nextQty;
  if (item.mode === 'rent') {
    item.rentalStartDate = nextStart ? startOfUtcDay(nextStart) : null;
    item.rentalEndDate = nextEnd ? startOfUtcDay(nextEnd) : null;
  }
  await cart.save();
  return enrichCart(userId);
}

async function removeItem(userId, itemId) {
  const cart = await getOrCreateCart(userId);
  cart.items = cart.items.filter((i) => String(i._id) !== String(itemId));
  await cart.save();
  return enrichCart(userId);
}

async function clearCart(userId) {
  await Cart.findOneAndUpdate({ userId }, { $set: { items: [] } }, { upsert: true });
  return enrichCart(userId);
}

module.exports = {
  enrichCart,
  addItem,
  updateItem,
  removeItem,
  clearCart,
};
