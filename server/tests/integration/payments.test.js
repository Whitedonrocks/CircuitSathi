const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../../src/app');
const { connectTestDB, clearTestDB, closeTestDB } = require('../setup');
const { User, Listing, Order } = require('../../src/models');
const { seedComponents, seedSettings } = require('../../src/seeds/seedHelpers');
const { signAccessToken } = require('../../src/services/authService');
const esewa = require('../../src/services/paymentGateways/esewaGateway');
const { autoConfirmDeliveredOrders } = require('../../src/jobs/backgroundJobs');

let sellerToken, buyerToken, listing;

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  await seedSettings();
  const comps = await seedComponents();
  const hash = await bcrypt.hash('Pass@1234', 6);
  const seller = await User.create({ name: 'Seller', email: 'ps@t.np', phone: '9800000010', passwordHash: hash, isVerified: true });
  const buyer = await User.create({ name: 'Buyer', email: 'pb@t.np', phone: '9800000020', passwordHash: hash, isVerified: true });
  sellerToken = signAccessToken(seller);
  buyerToken = signAccessToken(buyer);
  listing = await Listing.create({
    sellerId: seller._id,
    componentId: comps.get('arduino-uno-r3')._id,
    title: 'Uno R3 Sale',
    description: 'Clean tested Uno R3 board.',
    condition: 'good',
    listingType: 'sale',
    salePrice: 1000,
    totalQuantity: 2,
    availableQuantity: 2,
    status: 'approved',
  });
});

afterAll(async () => {
  await closeTestDB();
});

async function checkoutAndPay() {
  await request(app)
    .post('/api/v1/cart/items')
    .set('Authorization', `Bearer ${buyerToken}`)
    .send({ listingId: String(listing._id), mode: 'sale', quantity: 1 });
  const chk = await request(app)
    .post('/api/v1/orders/checkout')
    .set('Authorization', `Bearer ${buyerToken}`);
  const { checkoutGroupId, orders } = chk.body.data;

  const init = await request(app)
    .post('/api/v1/payments/initiate')
    .set('Authorization', `Bearer ${buyerToken}`)
    .send({ checkoutGroupId, gateway: 'esewa' });
  expect(init.status).toBe(201);
  const { transactionUuid, fields } = init.body.data.gatewayPayload;

  const callbackObj = {
    transaction_code: '000TEST123',
    status: 'COMPLETE',
    total_amount: fields.total_amount,
    transaction_uuid: transactionUuid,
    product_code: fields.product_code,
    signed_field_names: 'total_amount,transaction_uuid,product_code',
  };
  callbackObj.signature = esewa.signEsewaPayload({
    totalAmount: callbackObj.total_amount,
    transactionUuid: callbackObj.transaction_uuid,
    productCode: callbackObj.product_code,
  });
  const base64Data = Buffer.from(JSON.stringify(callbackObj)).toString('base64');

  jest.spyOn(esewa, 'checkTransactionStatus').mockResolvedValue({
    product_code: 'EPAYTEST',
    transaction_uuid: transactionUuid,
    total_amount: Number(fields.total_amount),
    status: 'COMPLETE',
    ref_id: '000TEST123',
  });

  const verify = await request(app).post('/api/v1/payments/verify/esewa').send({ data: base64Data });
  return { order: orders[0], base64Data, verify, callbackObj };
}

describe('Payments, Escrow Lifecycle & Idempotency (REQ-27, REQ-35 to REQ-39, REQ-61, REQ-62)', () => {
  test('eSewa verify marks order paid_held, duplicate callback is ignored, full sale completion applies 5% commission', async () => {
    const { order, base64Data, verify } = await checkoutAndPay();
    expect(verify.status).toBe(200);
    expect(verify.body.data.alreadyVerified).toBe(false);

    // Duplicate callback safely ignored (REQ-39)
    const dup = await request(app).post('/api/v1/payments/verify/esewa').send({ data: base64Data });
    expect(dup.status).toBe(200);
    expect(dup.body.data.alreadyVerified).toBe(true);

    // Accept -> Handover -> Auto-confirm after 3 days
    await request(app).patch(`/api/v1/orders/${order._id}/accept`).set('Authorization', `Bearer ${sellerToken}`);
    await request(app)
      .patch(`/api/v1/orders/${order._id}/handover`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ notes: 'Handed over in lab 2' });

    await Order.findByIdAndUpdate(order._id, { 'handover.autoConfirmAt': new Date(Date.now() - 1000) });
    const autoCount = await autoConfirmDeliveredOrders();
    expect(autoCount).toBe(1);

    const completed = await Order.findById(order._id);
    expect(completed.status).toBe('completed');
    expect(completed.settlementStatus).toBe('released');
    expect(completed.commissionAmount).toBe(50); // 5% of 1000
    expect(completed.sellerPayable).toBe(950);
  });

  test('Seller reject transitions order to refunded with 0 commission and restores stock', async () => {
    const { order } = await checkoutAndPay();
    const rej = await request(app)
      .patch(`/api/v1/orders/${order._id}/reject`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ reason: 'Out of stock physically' });
    expect(rej.status).toBe(200);
    expect(rej.body.data.status).toBe('refunded');
    expect(rej.body.data.commissionAmount).toBe(0);
    expect(rej.body.data.refundAmount).toBe(1000);
    expect((await Listing.findById(listing._id)).availableQuantity).toBe(2);
  });
});
