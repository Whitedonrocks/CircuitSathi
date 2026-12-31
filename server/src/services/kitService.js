const { Component, Kit, Listing, Cart } = require('../models');
const { evaluateKitCompatibility } = require('../modules/compatibility');
const ApiError = require('../utils/ApiError');

async function loadAndEvaluate(boardComponentId, items = []) {
  const board = await Component.findById(boardComponentId).lean();
  if (!board || board.componentRole !== 'board') {
    throw new ApiError(400, 'Selected main board component is invalid.');
  }

  const ids = items.map((i) => i.componentId);
  const parts = await Component.find({ _id: { $in: ids } }).lean();
  const partMap = new Map(parts.map((p) => [String(p._id), p]));

  const evalItems = [];
  for (const item of items) {
    const comp = partMap.get(String(item.componentId));
    if (!comp) {
      throw new ApiError(404, `Component not found: ${item.componentId}`);
    }
    evalItems.push({ component: comp, quantity: item.quantity });
  }

  const report = evaluateKitCompatibility(board, evalItems);
  return { board, evalItems, report };
}

async function checkCompatibilityStateless({ boardComponentId, items }) {
  const { board, report } = await loadAndEvaluate(boardComponentId, items);
  return { board: { _id: board._id, name: board.name, slug: board.slug }, report };
}

async function listMyKits(userId) {
  return Kit.find({ userId })
    .populate('boardComponentId', 'name slug category specs boardSpecs imageUrl')
    .populate('items.componentId', 'name slug category specs imageUrl')
    .sort({ updatedAt: -1 })
    .lean();
}

async function getKitById(kitId, userId) {
  const kit = await Kit.findOne({ _id: kitId, userId })
    .populate('boardComponentId')
    .populate('items.componentId')
    .lean();
  if (!kit) throw new ApiError(404, 'Kit not found.');

  const report = evaluateKitCompatibility(
    kit.boardComponentId,
    (kit.items || []).map((i) => ({ component: i.componentId, quantity: i.quantity }))
  );
  return { kit, report };
}

async function createKit(userId, payload) {
  const { report } = await loadAndEvaluate(payload.boardComponentId, payload.items);
  const kit = await Kit.create({
    userId,
    title: payload.title,
    description: payload.description || '',
    boardComponentId: payload.boardComponentId,
    items: payload.items || [],
    lastCompatibilitySummary: {
      overallStatus: report.overallStatus,
      checkedAt: new Date(),
    },
  });
  return { kit, report };
}

async function updateKit(kitId, userId, payload) {
  const kit = await Kit.findOne({ _id: kitId, userId });
  if (!kit) throw new ApiError(404, 'Kit not found.');

  if (payload.title !== undefined) kit.title = payload.title;
  if (payload.description !== undefined) kit.description = payload.description;
  if (payload.boardComponentId !== undefined) kit.boardComponentId = payload.boardComponentId;
  if (payload.items !== undefined) kit.items = payload.items;

  const { report } = await loadAndEvaluate(kit.boardComponentId, kit.items);
  kit.lastCompatibilitySummary = {
    overallStatus: report.overallStatus,
    checkedAt: new Date(),
  };
  await kit.save();
  return { kit, report };
}

async function deleteKit(kitId, userId) {
  const res = await Kit.deleteOne({ _id: kitId, userId });
  if (res.deletedCount === 0) throw new ApiError(404, 'Kit not found.');
  return { deleted: true };
}

/**
 * REQ-21: Resolve kit components to lowest-priced approved in-stock sale listings
 * (excluding user's own listings per REQ-60). Returns alternatives and unavailable list.
 */
async function resolveKitListings(kitId, userId) {
  const kit = await Kit.findOne({ _id: kitId, userId })
    .populate('boardComponentId')
    .populate('items.componentId')
    .lean();
  if (!kit) throw new ApiError(404, 'Kit not found.');

  const needed = [
    { component: kit.boardComponentId, quantity: 1, role: 'board' },
    ...(kit.items || []).map((i) => ({ component: i.componentId, quantity: i.quantity, role: 'part' })),
  ].filter((n) => n.component);

  const resolved = [];
  const unavailable = [];

  for (const entry of needed) {
    const comp = entry.component;
    const candidates = await Listing.find({
      componentId: comp._id,
      status: 'approved',
      deletedAt: null,
      sellerId: { $ne: userId },
      availableQuantity: { $gte: entry.quantity },
    })
      .populate('sellerId', 'name sellerStats')
      .sort({ salePrice: 1, dailyRate: 1 })
      .lean();

    if (candidates.length === 0) {
      unavailable.push({
        componentId: comp._id,
        name: comp.name,
        quantity: entry.quantity,
        reason: 'No approved in-stock listing available from another seller.',
      });
      continue;
    }

    // Prefer lowest-priced sale/both listing; fallback to rent listing
    const saleCandidates = candidates.filter((c) => c.listingType === 'sale' || c.listingType === 'both');
    const chosen = saleCandidates.length > 0 ? saleCandidates[0] : candidates[0];
    const defaultMode = saleCandidates.length > 0 ? 'sale' : 'rent';

    resolved.push({
      componentId: comp._id,
      componentName: comp.name,
      role: entry.role,
      quantity: entry.quantity,
      defaultMode,
      selectedListing: chosen,
      alternatives: candidates,
    });
  }

  return { kitId: kit._id, title: kit.title, resolved, unavailable };
}

async function addKitToCart(kitId, userId, selections = []) {
  const kit = await Kit.findOne({ _id: kitId, userId });
  if (!kit) throw new ApiError(404, 'Kit not found.');

  const cartService = require('./cartService');
  const added = [];
  const skipped = [];

  for (const sel of selections) {
    try {
      await cartService.addItem(userId, sel);
      added.push(sel.listingId);
    } catch (err) {
      skipped.push({ listingId: sel.listingId, reason: err.message });
    }
  }

  const cart = await Cart.findOne({ userId }).lean();
  return { added, skipped, cart };
}

module.exports = {
  checkCompatibilityStateless,
  listMyKits,
  getKitById,
  createKit,
  updateKit,
  deleteKit,
  resolveKitListings,
  addKitToCart,
};
