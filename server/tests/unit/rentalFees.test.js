const {
  calculateRentalPricing,
  calculateLateFee,
  calculateCommission,
} = require('../../src/services/rentalMath');

describe('Rental Fees, Late Fees & Commission Math (unit)', () => {
  test('Calculates rental fee and separate deposit (REQ-29)', () => {
    const res = calculateRentalPricing({
      dailyRate: 50,
      depositPerUnit: 500,
      quantity: 2,
      startDate: '2027-01-10',
      endDate: '2027-01-15',
    });
    expect(res.rentalDays).toBe(5);
    expect(res.rentalFee).toBe(500);
    expect(res.depositTotal).toBe(1000);
    expect(res.totalDue).toBe(1500);
  });

  test('Calculates 1.5x daily late fee for overdue return (REQ-33)', () => {
    const res = calculateLateFee({
      dueDate: '2027-01-10',
      returnedAt: '2027-01-12',
      dailyRate: 40,
      quantity: 1,
      depositAmount: 500,
      lateFeeMultiplier: 1.5,
      maxLateFeePercentOfDeposit: 100,
    });
    expect(res.overdueDays).toBe(2);
    expect(res.lateFeeAmount).toBe(120); // 2 * 40 * 1.5
    expect(res.capped).toBe(false);
  });

  test('Caps late fee at 100% of deposit (Appendix C #2)', () => {
    const res = calculateLateFee({
      dueDate: '2027-01-01',
      returnedAt: '2027-01-20',
      dailyRate: 50,
      quantity: 1,
      depositAmount: 300,
      lateFeeMultiplier: 1.5,
      maxLateFeePercentOfDeposit: 100,
    });
    expect(res.overdueDays).toBe(19);
    expect(res.rawLateFee).toBe(1425);
    expect(res.lateFeeAmount).toBe(300);
    expect(res.capped).toBe(true);
  });

  test('Commission applies strictly to fee subtotal, never refundable deposit (REQ-61)', () => {
    const comm = calculateCommission(500, 5);
    expect(comm.commissionAmount).toBe(25);
    expect(comm.sellerPayable).toBe(475);
  });
});
