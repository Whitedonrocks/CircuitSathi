const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../../src/app');
const { connectTestDB, clearTestDB, closeTestDB } = require('../setup');
const { User, Listing, Order } = require('../../src/models');
const { seedComponents, seedSettings } = require('../../src/seeds/seedHelpers');
const { signAccessToken } = require('../../src/services/authService');
const { releaseExpiredReservations } = require('../../src/jobs/backgroundJobs');

let seller, buyer1, buyer2;
let sellerToken, buyer1Token, buyer2Token;
let lastUnitListing, rentalListing;

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  await seedSettings();
  const comps = await seedComponents();
  const hash = await bcrypt.hash('Pass@1234', 6);
  seller = await User.create({ name: 'Seller', email: 's@t.np', phone: '9800000001', passwordHash: hash, isVerified: true });
  buyer1 = await User.create({ name: 'Buyer1', email: 'b1@t.np', phone: '9800000002', passwordHash: hash, isVerified: true });
  buyer2 = await User.create({ name: 'Buyer2', email: 'b2@t.np', phone: '9800000003', passwordHash: hash, isVerified: true });
  sellerToken = signAccessToken(seller);
  buyer1Token = signAccessToken(buyer1);
  buyer2Token = signAccessToken(buyer2);

  lastUnitListing = await Listing.create({
    sellerId: seller._id,
    componentId: comps.get('esp32-devkit-v1')._id,
    title: 'Last ESP32 DevKit V1',
    description: 'Only one unit left in stock.',
    condition: 'new',
    listingType: 'sale',
    salePrice: 750,
    totalQuantity: 1,
    availableQuantity: 1,
    status: 'approved',
  });

  rentalListing = await Listing.create({
    sellerId: seller._id,
    componentId: comps.get('arduino-uno-r3')._id,
    title: 'Rentable Uno R3',
    description: 'Available for semester rental.',
    condition: 'like_new',
    listingType: 'rent',
    dailyRate: 40,
    deposit: 400,
    maxRentalDays: 30,
    totalQuantity: 2,
    availableQuantity: 2,
    status: 'approved',
  });
});

afterAll(async () => {
  await closeTestDB();
});

describe('Atomic Concurrent Checkout & Homogeneous Split (REQ-25, REQ-26, REQ-60)', () => {
  test('Two concurrent buyers racing for the last unit -> exactly 1 succeeds (201) and 1 fails (409)', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${buyer1Token}`)
      .send({ listingId: String(lastUnitListing._id), mode: 'sale', quantity: 1 });
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${buyer2Token}`)
      .send({ listingId: String(lastUnitListing._id), mode: 'sale', quantity: 1 });

    const [res1, res2] = await Promise.all([
      request(app).post('/api/v1/orders/checkout').set('Authorization', `Bearer ${buyer1Token}`),
      request(app).post('/api/v1/orders/checkout').set('Authorization', `Bearer ${buyer2Token}`),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const freshListing = await Listing.findById(lastUnitListing._id);
    expect(freshListing.availableQuantity).toBe(0);
  });

  test('Blocks seller from buying their own listing (REQ-60)', async () => {
    const res = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ listingId: String(lastUnitListing._id), mode: 'sale', quantity: 1 });
    expect(res.status).toBe(403);
  });

  test('Splits mixed sale + rental cart into homogeneous orders sharing one checkoutGroupId', async () => {
    const futureStart = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const futureEnd = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${buyer1Token}`)
      .send({ listingId: String(lastUnitListing._id), mode: 'sale', quantity: 1 });
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${buyer1Token}`)
      .send({
        listingId: String(rentalListing._id),
        mode: 'rent',
        quantity: 1,
        rentalStartDate: futureStart,
        rentalEndDate: futureEnd,
      });

    const checkoutRes = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${buyer1Token}`);
    expect(checkoutRes.status).toBe(201);
    const { checkoutGroupId, orders } = checkoutRes.body.data;
    expect(checkoutGroupId).toBeTruthy();
    expect(orders).toHaveLength(2);
    expect(orders.map((o) => o.orderType).sort()).toEqual(['rental', 'sale']);
    expect(orders[0].checkoutGroupId).toBe(orders[1].checkoutGroupId);
  });

  test('Expired pending_payment reservation restores stock automatically (REQ-26)', async () => {
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${buyer1Token}`)
      .send({ listingId: String(lastUnitListing._id), mode: 'sale', quantity: 1 });

    const checkoutRes = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${buyer1Token}`);
    expect(checkoutRes.status).toBe(201);
    expect((await Listing.findById(lastUnitListing._id)).availableQuantity).toBe(0);

    const orderId = checkoutRes.body.data.orders[0]._id;
    await Order.findByIdAndUpdate(orderId, { reservationExpiresAt: new Date(Date.now() - 1000) });

    const released = await releaseExpiredReservations();
    expect(released).toBe(1);
    expect((await Listing.findById(lastUnitListing._id)).availableQuantity).toBe(1);
    expect((await Order.findById(orderId)).status).toBe('cancelled');
  });
});
