/**
 * Shared rental overlap & dual-mode stock helpers (REQ-25, REQ-30).
 *
 * Uses a sweep-line algorithm over active/reserved rentals so we get exact
 * peak concurrent booked quantity inside any [windowStart, windowEnd) range.
 */
const { Rental } = require('../models');
const { startOfUtcDay } = require('./rentalMath');

const BLOCKING_RENTAL_STATUSES = ['reserved', 'active', 'return_submitted', 'disputed'];

function computePeakOverlap(rentals, windowStart, windowEnd) {
  const start = startOfUtcDay(windowStart).getTime();
  const end = startOfUtcDay(windowEnd).getTime();
  const events = [];

  for (const r of rentals) {
    const rs = startOfUtcDay(r.startDate).getTime();
    const re = startOfUtcDay(r.dueDate).getTime();
    if (rs < end && re > start) {
      const clampedStart = Math.max(rs, start);
      const clampedEnd = Math.min(re, end);
      // End events sort before start events at same timestamp (half-open [start, end))
      events.push({ time: clampedStart, type: 1, qty: Number(r.quantity || 0) });
      events.push({ time: clampedEnd, type: -1, qty: -Number(r.quantity || 0) });
    }
  }

  events.sort((a, b) => a.time - b.time || a.type - b.type);

  let current = 0;
  let peak = 0;
  for (const ev of events) {
    current += ev.qty;
    if (current > peak) peak = current;
  }
  return peak;
}

async function getOverlappingBookedQty(
  listingId,
  startDate,
  endDate,
  session = null,
  excludeRentalId = null
) {
  const s = startOfUtcDay(startDate);
  const e = startOfUtcDay(endDate);
  const filter = {
    listingId,
    deletedAt: null,
    status: { $in: BLOCKING_RENTAL_STATUSES },
    startDate: { $lt: e },
    dueDate: { $gt: s },
  };
  if (excludeRentalId) {
    filter._id = { $ne: excludeRentalId };
  }
  const query = Rental.find(filter).select('startDate dueDate quantity');
  if (session) query.session(session);
  const rentals = await query.lean();
  return computePeakOverlap(rentals, s, e);
}

/**
 * Dual-mode ('both') sale check: computes the peak overlapping booked rental quantity
 * from today onwards across all blocking rentals.
 */
async function getPeakFutureBookedQty(
  listingId,
  fromDate = new Date(),
  session = null,
  excludeRentalId = null
) {
  const from = startOfUtcDay(fromDate);
  const filter = {
    listingId,
    deletedAt: null,
    status: { $in: BLOCKING_RENTAL_STATUSES },
    dueDate: { $gt: from },
  };
  if (excludeRentalId) {
    filter._id = { $ne: excludeRentalId };
  }
  const query = Rental.find(filter).select('startDate dueDate quantity');
  if (session) query.session(session);
  const rentals = await query.lean();
  if (rentals.length === 0) return 0;

  let maxEnd = from.getTime() + 86400000;
  for (const r of rentals) {
    const t = startOfUtcDay(r.dueDate).getTime();
    if (t > maxEnd) maxEnd = t;
  }
  return computePeakOverlap(rentals, from, new Date(maxEnd + 86400000));
}

async function getBookedIntervals(listingId) {
  const from = startOfUtcDay(new Date());
  return Rental.find({
    listingId,
    deletedAt: null,
    status: { $in: BLOCKING_RENTAL_STATUSES },
    dueDate: { $gt: from },
  })
    .select('startDate dueDate quantity status')
    .sort({ startDate: 1 })
    .lean();
}

module.exports = {
  BLOCKING_RENTAL_STATUSES,
  computePeakOverlap,
  getOverlappingBookedQty,
  getPeakFutureBookedQty,
  getBookedIntervals,
};
