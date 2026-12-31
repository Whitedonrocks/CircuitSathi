/**
 * Content-based recommendation engine (REQ-13).
 * Pure scoring helper + DB query wrapper recommending approved, in-stock listings
 * by electrical compatibility, category synergy, shared interfaces, and ratings.
 */
const { evaluateKitCompatibility } = require('../modules/compatibility');

function scoreCandidateListing(sourceComponent, candidateListing) {
  const candComp = candidateListing.componentId;
  if (!sourceComponent || !candComp) return 0;

  let score = 0;

  // Avoid recommending the exact same component as top match (still small fallback score)
  const sameComponent = String(sourceComponent._id) === String(candComp._id);
  if (sameComponent) {
    score -= 10;
  }

  // Board <-> Part compatibility boost
  if (sourceComponent.componentRole === 'board' && candComp.componentRole === 'part') {
    if (candComp.specs?.isPassiveAccessory) {
      score += 25;
    } else {
      const evalResult = evaluateKitCompatibility(sourceComponent, [{ component: candComp, quantity: 1 }]);
      if (evalResult.overallStatus === 'compatible') score += 45;
      else if (evalResult.overallStatus === 'warning') score += 20;
      else if (evalResult.overallStatus === 'incompatible') score -= 15;
    }
  } else if (sourceComponent.componentRole === 'part' && candComp.componentRole === 'board') {
    const evalResult = evaluateKitCompatibility(candComp, [{ component: sourceComponent, quantity: 1 }]);
    if (evalResult.overallStatus === 'compatible') score += 45;
    else if (evalResult.overallStatus === 'warning') score += 20;
    else if (evalResult.overallStatus === 'incompatible') score -= 15;
  } else {
    // Part <-> Part or Board <-> Board similarity
    if (sourceComponent.category && sourceComponent.category === candComp.category) {
      score += 20;
    }
    if (
      sourceComponent.specs?.logicVoltage != null &&
      sourceComponent.specs.logicVoltage === candComp.specs?.logicVoltage
    ) {
      score += 18;
    }
    const srcIfaces = new Set(sourceComponent.specs?.interfaces || []);
    const candIfaces = candComp.specs?.interfaces || [];
    const overlap = candIfaces.filter((i) => srcIfaces.has(i) && i !== 'passive').length;
    score += overlap * 8;
    if (candComp.specs?.isPassiveAccessory) score += 12;
  }

  // Rating weight (listing & seller average rating)
  const listingRating = Number(candidateListing.avgRating || 0);
  const sellerRating = Number(candidateListing.sellerId?.sellerStats?.avgRating || 0);
  score += listingRating * 2 + sellerRating;

  return Math.round(score * 100) / 100;
}

function rankRecommendations(sourceComponent, candidates = [], limit = 6) {
  return candidates
    .map((listing) => ({
      listing,
      score: scoreCandidateListing(sourceComponent, listing),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

async function getRecommendationsForListing(listingId, limit = 6) {
  const { Listing } = require('../models');
  const source = await Listing.findOne({ _id: listingId, deletedAt: null }).populate('componentId');
  if (!source || !source.componentId) return [];

  const candidates = await Listing.find({
    _id: { $ne: source._id },
    status: 'approved',
    availableQuantity: { $gt: 0 },
    deletedAt: null,
  })
    .populate('componentId')
    .populate('sellerId', 'name sellerStats')
    .limit(60)
    .lean();

  const ranked = rankRecommendations(source.componentId.toObject(), candidates, limit);
  return ranked.map(({ listing, score }) => ({ ...listing, recommendationScore: score }));
}

module.exports = {
  scoreCandidateListing,
  rankRecommendations,
  getRecommendationsForListing,
};
