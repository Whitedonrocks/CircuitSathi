const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../../src/app');
const { getOutbox } = require('../../src/config/mailer');
const { connectTestDB, clearTestDB, closeTestDB } = require('../setup');
const { User, Listing, Order, Dispute, Review, AdminAuditLog } = require('../../src/models');
const { seedComponents, seedSettings } = require('../../src/seeds/seedHelpers');
const { signAccessToken } = require('../../src/services/authService');

let adminToken, seller, sellerToken, buyer, buyerToken, listing;

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  await seedSettings();
  const comps = await seedComponents();
  const hash = await bcrypt.hash('Pass@1234', 6);
  const admin = await User.create({ name: 'Admin', email: 'ad@t.np', phone: '9800000090', passwordHash: hash, role: 'admin', isVerified: true });
  seller = await User.create({ name: 'Seller', email: 'rs@t.np', phone: '9800000091', passwordHash: hash, isVerified: true });
  buyer = await User.create({ name: 'Buyer', email: 'rb@t.np', phone: '9800000092', passwordHash: hash, isVerified: true });
  adminToken = signAccessToken(admin);
  sellerToken = signAccessToken(seller);
  buyerToken = signAccessToken(buyer);

  listing = await Listing.create({
    sellerId: seller._id,
    componentId: comps.get('dht22-am2302')._id,
    title: 'DHT22 Sensor',
    description: 'Accurate sensor.',
    condition: 'new',
    listingType: 'sale',
    salePrice: 400,
    totalQuantity: 3,
    availableQuantity: 3,
    status: 'approved',
  });
});

afterAll(async () => {
  await closeTestDB();
});

describe('Reviews, Disputes & Admin Integration (REQ-40 to REQ-49)', () => {
  test('One review per completed order item updates both listing and seller rating', async () => {
    const order = await Order.create({
      orderNumber: 'CS-REV-001',
      checkoutGroupId: 'CHK-REV-001',
      buyerId: buyer._id,
      sellerId: seller._id,
      orderType: 'sale',
      items: [
        {
          listingId: listing._id,
          componentId: listing.componentId,
          titleSnapshot: listing.title,
          quantity: 1,
          unitPrice: 400,
          lineSubtotal: 400,
        },
      ],
      subtotal: 400,
      grandTotal: 400,
      status: 'completed',
      settlementStatus: 'released',
      commissionRateSnapshot: 5,
      commissionAmount: 20,
      sellerPayable: 380,
    });

    const revRes = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        orderId: String(order._id),
        orderItemId: String(order.items[0]._id),
        rating: 5,
        comment: 'Great sensor, fast handover!',
      });
    expect(revRes.status).toBe(201);

    // Duplicate review rejected
    const dupRes = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        orderId: String(order._id),
        orderItemId: String(order.items[0]._id),
        rating: 4,
      });
    expect(dupRes.status).toBe(409);

    const updatedListing = await Listing.findById(listing._id);
    const updatedSeller = await User.findById(seller._id);
    expect(updatedListing.avgRating).toBe(5);
    expect(updatedListing.reviewCount).toBe(1);
    expect(updatedSeller.sellerStats.avgRating).toBe(5);
    expect(updatedSeller.sellerStats.reviewCount).toBe(1);
  });

  test('Dispute freezes settlement; Admin full_refund -> refunded (0 commission) & emails both parties; settings + reports + audit logs', async () => {
    const order = await Order.create({
      orderNumber: 'CS-DSP-001',
      checkoutGroupId: 'CHK-DSP-001',
      buyerId: buyer._id,
      sellerId: seller._id,
      orderType: 'sale',
      items: [
        {
          listingId: listing._id,
          componentId: listing.componentId,
          titleSnapshot: listing.title,
          quantity: 1,
          unitPrice: 400,
          lineSubtotal: 400,
        },
      ],
      subtotal: 400,
      grandTotal: 400,
      status: 'handed_over',
      settlementStatus: 'held',
      handover: { sellerConfirmedAt: new Date() },
    });

    const dspRes = await request(app)
      .post('/api/v1/disputes')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        orderId: String(order._id),
        reason: 'faulty',
        description: 'Sensor reads NaN consistently on multiple boards.',
      });
    expect(dspRes.status).toBe(201);
    expect((await Order.findById(order._id)).settlementStatus).toBe('frozen');

    const resolveRes = await request(app)
      .patch(`/api/v1/admin/disputes/${dspRes.body.data._id}/resolve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        outcome: 'full_refund',
        adminNote: 'Verified faulty unit from photo evidence.',
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.order.status).toBe('refunded');
    expect(resolveRes.body.data.order.commissionAmount).toBe(0);

    // Both parties emailed (REQ-43)
    const emails = getOutbox().map((m) => m.to);
    expect(emails).toContain('rb@t.np');
    expect(emails).toContain('rs@t.np');

    // Settings update
    const setRes = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ commissionRatePercent: 8 });
    expect(setRes.status).toBe(200);
    expect(setRes.body.data.commissionRatePercent).toBe(8);

    // Suspend seller revokes token immediately (REQ-46)
    const suspRes = await request(app)
      .patch(`/api/v1/admin/users/${seller._id}/suspend`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ suspended: true, reason: 'Repeated faulty listings' });
    expect(suspRes.status).toBe(200);
    const revokedCheck = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(revokedCheck.status).toBe(401);

    // Reports & audit logs
    const report = await request(app)
      .get('/api/v1/admin/reports/summary')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(report.status).toBe(200);
    expect(report.body.data.totalUsers).toBe(3);

    const logs = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logs.status).toBe(200);
    expect(logs.body.data.length).toBeGreaterThanOrEqual(3);
  });

  test('Health check and sitemap.xml return valid responses', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);

    const sitemap = await request(app).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.text).toContain('<urlset');
    expect(sitemap.text).toContain(`/listings/${listing._id}`);
  });

  test('Admin reset-demo restores original seeded state while keeping active admin session valid', async () => {
    // Non-admin is forbidden
    const forbidden = await request(app)
      .post('/api/v1/admin/reset-demo')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(forbidden.status).toBe(403);

    // Seed some disposable transactional data
    await Order.create({
      orderNumber: 'CS-RESET-TEST-1',
      checkoutGroupId: 'CHK-RESET-TEST',
      buyerId: buyer._id,
      sellerId: seller._id,
      orderType: 'sale',
      items: [
        {
          listingId: listing._id,
          componentId: listing.componentId,
          titleSnapshot: listing.title,
          quantity: 1,
          unitPrice: 400,
          lineSubtotal: 400,
        },
      ],
      subtotal: 400,
      grandTotal: 400,
      status: 'completed',
      settlementStatus: 'released',
    });

    const resetRes = await request(app)
      .post('/api/v1/admin/reset-demo')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);
    expect(resetRes.body.data.counts).toMatchObject({
      components: 26,
      listings: 25,
      approvedListings: 23,
      pendingListings: 2,
      kits: 2,
    });

    const kiran = await User.findOne({ email: 'kiran@student.edu.np' });
    expect(kiran).toBeTruthy();
    expect(await Listing.countDocuments({ sellerId: kiran._id })).toBe(0);

    expect(await Order.countDocuments({})).toBe(0);
    expect(await Dispute.countDocuments({})).toBe(0);
    expect(await Review.countDocuments({})).toBe(0);

    // Active admin token stays valid
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(me.status).toBe(200);

    // Audit log contains demo_reset entry
    const logs = await AdminAuditLog.find({ action: 'demo_reset' }).lean();
    expect(logs.length).toBe(1);
  });
});
