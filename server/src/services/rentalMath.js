/**
 * Pure rental pricing, late fee, and commission math (REQ-29, REQ-33, REQ-61).
 */
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function startOfUtcDay(dateInput) {
  const d = new Date(dateInput);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function calculateRentalDays(startDate, endDate) {
  const s = startOfUtcDay(startDate);
  const e = startOfUtcDay(endDate);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    throw new Error('Invalid rental dates');
  }
  const diffDays = Math.round((e.getTime() - s.getTime()) / MS_PER_DAY);
  if (diffDays <= 0) {
    throw new Error('Rental end date must be after start date');
  }
  return diffDays;
}

function calculateRentalPricing({ dailyRate, depositPerUnit, quantity, startDate, endDate }) {
  const rentalDays = calculateRentalDays(startDate, endDate);
  const qty = Math.max(1, Number(quantity || 1));
  const rentalFee = roundMoney(Number(dailyRate) * rentalDays * qty);
  const depositTotal = roundMoney(Number(depositPerUnit) * qty);
  const totalDue = roundMoney(rentalFee + depositTotal);
  return { rentalDays, rentalFee, depositTotal, totalDue };
}

/**
 * Overdue late fee = overdueDays * dailyRate * quantity * multiplier,
 * capped at maxLateFeePercentOfDeposit% of depositAmount (default 100%).
 */
function calculateLateFee({
  dueDate,
  returnedAt = new Date(),
  dailyRate,
  quantity = 1,
  depositAmount,
  lateFeeMultiplier = 1.5,
  maxLateFeePercentOfDeposit = 100,
}) {
  const due = startOfUtcDay(dueDate);
  const ret = startOfUtcDay(returnedAt);
  const overdueDays = Math.max(0, Math.round((ret.getTime() - due.getTime()) / MS_PER_DAY));
  if (overdueDays === 0) {
    return {
      overdueDays: 0,
      rawLateFee: 0,
      lateFeeAmount: 0,
      capAmount: roundMoney((Number(depositAmount) * Number(maxLateFeePercentOfDeposit)) / 100),
      capped: false,
    };
  }
  const rawLateFee = roundMoney(overdueDays * Number(dailyRate) * Number(quantity) * Number(lateFeeMultiplier));
  const capAmount = roundMoney((Number(depositAmount) * Number(maxLateFeePercentOfDeposit)) / 100);
  const lateFeeAmount = Math.min(rawLateFee, capAmount);
  return {
    overdueDays,
    rawLateFee,
    lateFeeAmount,
    capAmount,
    capped: rawLateFee > capAmount,
  };
}

/**
 * REQ-61: Commission applies ONLY to completed sale/rental fee subtotal — NEVER deposits.
 */
function calculateCommission(feeSubtotal, commissionRatePercent = 5) {
  const subtotal = Math.max(0, Number(feeSubtotal || 0));
  const rate = Math.min(20, Math.max(0, Number(commissionRatePercent || 0)));
  const commissionAmount = roundMoney((subtotal * rate) / 100);
  const sellerPayable = roundMoney(subtotal - commissionAmount);
  return { commissionRatePercent: rate, commissionAmount, sellerPayable };
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

module.exports = {
  MS_PER_DAY,
  startOfUtcDay,
  calculateRentalDays,
  calculateRentalPricing,
  calculateLateFee,
  calculateCommission,
  roundMoney,
};
