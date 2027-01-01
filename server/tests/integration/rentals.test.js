const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../../src/app');
const { connectTestDB, clearTestDB, closeTestDB } = require('../setup');
const { User, Listing, Order, Rental } = require('../../src/models');
const { seedComponents, seedSettings } = require('../../src/seeds/seedHelpers');
const { signAccessToken } = require('../../src/services/authService');

let lenderToken, borrower1Token, borrower2Token, bothListing;

const dayFromNow = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  await seedSettings();
  const comps = await seedComponents();
  const hash = await bcrypt.hash('Pass@1234', 6);
  const lender = await User.create({ name: 'Lender', email: 'l@t.np', phone: '9800000031', passwordHash: hash, isVerified: true });
  const b1 = await User.create({ name: 'B1', email: 'rb1@t.np', phone: '9800000032', passwordHash: hash, isVerified: true });
  const b2 = await User.create({ name: 'B2', email: 'rb2@t.np', phone: '9800000033', passwordHash: hash, isVerified: true });
  lenderToken = signAccessToken(lender);
  borrower1Token = signAccessToken(b1);
  borrower2Token = signAccessToken(b2);

  bothListing = await Listing.create({
    sellerId: lender._id,
    componentId: comps.get('arduino-uno-r3')._id,
    title: 'Dual-Mode Uno R3',
    description: 'Available for sale or rent.',
    condition: 'like_new',
    listingType: 'both',
    salePrice: 900,
    dailyRate: 50,
    deposit: 300,
    maxRentalDays: 30,
    totalQuantity: 1,
    availableQuantity: 1,
    status: 'approved',
  });
});

afterAll(async () => {
  await closeTestDB();
});

describe('Rentals, Overlap Blocking & Dual-Mode Stock Validation (REQ-29 to REQ-34)', () => {
  test('Blocks overlapping bookings, allows non-overlapping, blocks sale against booked future rental', async () => {
    // Borrower 1 rents days +2 to +5
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${borrower1Token}`)
      .send({
        listingId: String(bothListing._id),
        mode: 'rent',
        quantity: 1,
        rentalStartDate: dayFromNow(2),
        rentalEndDate: dayFromNow(5),
      });
    const chk1 = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${borrower1Token}`);
    expect(chk1.status).toBe(201);

    // Borrower 2 overlapping dates (+3 to +6) blocked (REQ-30)
    const overlapCart = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${borrower2Token}`)
      .send({
        listingId: String(bothListing._id),
        mode: 'rent',
        quantity: 1,
        rentalStartDate: dayFromNow(3),
        rentalEndDate: dayFromNow(6),
      });
    expect(overlapCart.status).toBe(409);

    // Borrower 2 non-overlapping dates (+5 to +8) succeeds
    const nonOverlapCart = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${borrower2Token}`)
      .send({
        listingId: String(bothListing._id),
        mode: 'rent',
        quantity: 1,
        rentalStartDate: dayFromNow(5),
        rentalEndDate: dayFromNow(8),
      });
    expect(nonOverlapCart.status).toBe(201);
    const chk2 = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${borrower2Token}`);
    expect(chk2.status).toBe(201);

    // Dual-mode ('both') sale is blocked because 1 unit is reserved for upcoming rentals
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${borrower2Token}`)
      .send({ listingId: String(bothListing._id), mode: 'sale', quantity: 1 });
    const saleChk = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${borrower2Token}`);
    expect(saleChk.status).toBe(409);
  });

  test('Return inspection settles overdue late fee (1.5x/day) and refunds remaining deposit with 0% commission on deposit', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${borrower1Token}`)
      .send({
        listingId: String(bothListing._id),
        mode: 'rent',
        quantity: 1,
        rentalStartDate: dayFromNow(1),
        rentalEndDate: dayFromNow(3), // 2 days -> rentalFee 100, deposit 300
      });
    const chk = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${borrower1Token}`);
    const orderId = chk.body.data.orders[0]._id;

    // Simulate payment verified
    await Order.findByIdAndUpdate(orderId, { status: 'paid_held', settlementStatus: 'held' });
    await request(app).patch(`/api/v1/orders/${orderId}/accept`).set('Authorization', `Bearer ${lenderToken}`);
    await request(app)
      .patch(`/api/v1/orders/${orderId}/handover`)
      .set('Authorization', `Bearer ${lenderToken}`)
      .send({ notes: 'Working cleanly' });

    const rental = await Rental.findOne({ orderId });
    expect(rental.status).toBe('active');

    // Borrower returns 2 days late (set dueDate to 2 days ago)
    await Rental.findByIdAndUpdate(rental._id, { dueDate: new Date(Date.now() - 2 * 86400000) });

    const retRes = await request(app)
      .patch(`/api/v1/rentals/${rental._id}/return`)
      .set('Authorization', `Bearer ${borrower1Token}`)
      .send({ notes: 'Returned intact' });
    expect(retRes.status).toBe(200);
    expect(retRes.body.data.status).toBe('return_submitted');

    const inspRes = await request(app)
      .patch(`/api/v1/rentals/${rental._id}/inspect`)
      .set('Authorization', `Bearer ${lenderToken}`)
      .send({ passed: true, notes: 'All pins working' });
    expect(inspRes.status).toBe(200);
    expect(inspRes.body.data.lateFee.overdueDays).toBe(2);
    expect(inspRes.body.data.lateFee.lateFeeAmount).toBe(150); // 2 * 50 * 1.5
    expect(inspRes.body.data.rental.depositRefundedAmount).toBe(150); // 300 - 150

    const completedOrder = await Order.findById(orderId);
    expect(completedOrder.status).toBe('completed');
    expect(completedOrder.commissionAmount).toBe(5); // 5% of 100 rentalFee, NEVER deposit!
    expect(completedOrder.sellerPayable).toBe(95);
  });

  test('Borrower can extend rental (overlap blocked), submit courier return details, and lender sees them', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${borrower1Token}`)
      .send({
        listingId: String(bothListing._id),
        mode: 'rent',
        quantity: 1,
        rentalStartDate: dayFromNow(1),
        rentalEndDate: dayFromNow(3), // 2 days -> rentalFee 100, deposit 300
      });
    const chk = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${borrower1Token}`);
    const orderId = chk.body.data.orders[0]._id;

    await Order.findByIdAndUpdate(orderId, { status: 'paid_held', settlementStatus: 'held' });
    await request(app).patch(`/api/v1/orders/${orderId}/accept`).set('Authorization', `Bearer ${lenderToken}`);
    await request(app)
      .patch(`/api/v1/orders/${orderId}/handover`)
      .set('Authorization', `Bearer ${lenderToken}`)
      .send({ notes: 'Clean board' });

    const rental = await Rental.findOne({ orderId });

    // Extend by +4 days -> dayFromNow(7)
    const extRes = await request(app)
      .patch(`/api/v1/rentals/${rental._id}/extend`)
      .set('Authorization', `Bearer ${borrower1Token}`)
      .send({ newDueDate: dayFromNow(7), paymentMethod: 'esewa' });
    expect(extRes.status).toBe(200);
    expect(extRes.body.data.extraDays).toBe(4);
    expect(extRes.body.data.additionalFee).toBe(200);
    expect(extRes.body.data.rental.extensions.length).toBe(1);
    expect((await Order.findById(orderId)).subtotal).toBe(300);

    // Another student books days +8 to +10, blocking extension past +8
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${borrower2Token}`)
      .send({
        listingId: String(bothListing._id),
        mode: 'rent',
        quantity: 1,
        rentalStartDate: dayFromNow(8),
        rentalEndDate: dayFromNow(10),
      });
    await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${borrower2Token}`);

    const blockedExt = await request(app)
      .patch(`/api/v1/rentals/${rental._id}/extend`)
      .set('Authorization', `Bearer ${borrower1Token}`)
      .send({ newDueDate: dayFromNow(10), paymentMethod: 'cod' });
    expect(blockedExt.status).toBe(409);

    // Return via courier with tracking details
    const retRes = await request(app)
      .patch(`/api/v1/rentals/${rental._id}/return`)
      .set('Authorization', `Bearer ${borrower1Token}`)
      .send({
        notes: 'Wrapped in bubble wrap',
        returnMethod: 'courier',
        returnCarrier: 'Pathao Parcel',
        returnTrackingNote: 'TRK-RET-99',
      });
    expect(retRes.status).toBe(200);

    // Lender sees borrower return method & tracking via order detail
    const detail = await request(app)
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${lenderToken}`);
    expect(detail.status).toBe(200);
    const ri = detail.body.data.rentals[0].returnInspection;
    expect(ri.returnMethod).toBe('courier');
    expect(ri.returnCarrier).toBe('Pathao Parcel');
    expect(ri.returnTrackingNote).toBe('TRK-RET-99');

    // Lender confirms receipt & passes inspection
    const inspRes = await request(app)
      .patch(`/api/v1/rentals/${rental._id}/inspect`)
      .set('Authorization', `Bearer ${lenderToken}`)
      .send({ passed: true, notes: 'Received safely' });
    expect(inspRes.status).toBe(200);
    expect(inspRes.body.data.rental.status).toBe('completed');
  });

  test('Borrower can buy out active dual-mode rental (Rent-to-Own) applying deposit toward sale price', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${borrower1Token}`)
      .send({
        listingId: String(bothListing._id),
        mode: 'rent',
        quantity: 1,
        rentalStartDate: dayFromNow(1),
        rentalEndDate: dayFromNow(3), // deposit 300, salePrice 900
      });
    const chk = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${borrower1Token}`);
    const orderId = chk.body.data.orders[0]._id;

    await Order.findByIdAndUpdate(orderId, { status: 'paid_held', settlementStatus: 'held' });
    await request(app).patch(`/api/v1/orders/${orderId}/accept`).set('Authorization', `Bearer ${lenderToken}`);
    await request(app)
      .patch(`/api/v1/orders/${orderId}/handover`)
      .set('Authorization', `Bearer ${lenderToken}`)
      .send({ notes: 'Handed over' });

    const rental = await Rental.findOne({ orderId });

    const buyRes = await request(app)
      .patch(`/api/v1/rentals/${rental._id}/buyout`)
      .set('Authorization', `Bearer ${borrower1Token}`)
      .send({ paymentMethod: 'esewa' });
    expect(buyRes.status).toBe(200);
    expect(buyRes.body.data.rental.status).toBe('bought_out');
    expect(buyRes.body.data.buyout).toMatchObject({
      salePriceTotal: 900,
      depositApplied: 300,
      balanceDue: 600,
      depositRefund: 0,
    });

    const updatedListing = await Listing.findById(bothListing._id);
    expect(updatedListing.availableQuantity).toBe(0);

    const updatedOrder = await Order.findById(orderId);
    expect(updatedOrder.status).toBe('completed');
    expect(
      updatedOrder.trackingHistory.some((e) =>
        /Purchased Permanently/i.test(e.label)
      )
    ).toBe(true);
  });
});
