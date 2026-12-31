const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../../src/app');
const { connectTestDB, clearTestDB, closeTestDB } = require('../setup');
const { User, Component } = require('../../src/models');
const { seedComponents } = require('../../src/seeds/seedHelpers');
const { signAccessToken } = require('../../src/services/authService');

let sellerToken;
let adminToken;
let compMap;

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  compMap = await seedComponents();
  const hash = await bcrypt.hash('Pass@1234', 6);
  const seller = await User.create({
    name: 'Seller User',
    email: 'seller@test.edu.np',
    phone: '9800000011',
    passwordHash: hash,
    role: 'user',
    isVerified: true,
  });
  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@test.edu.np',
    phone: '9800000099',
    passwordHash: hash,
    role: 'admin',
    isVerified: true,
  });
  sellerToken = signAccessToken(seller);
  adminToken = signAccessToken(admin);
});

afterAll(async () => {
  await closeTestDB();
});

const SAMPLE_PHOTOS = [{ url: '/images/components/arduino-uno-r3.jpg', publicId: 'uno-test' }];

describe('Listings & Safety Integration (REQ-5 to REQ-12, REQ-52)', () => {
  test('Requires at least 1 uploaded photo when creating a listing', async () => {
    const uno = compMap.get('arduino-uno-r3');
    const noPhotoRes = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        componentId: String(uno._id),
        title: 'Arduino Uno Without Photo',
        description: 'Should fail validation because photos array is empty.',
        condition: 'like_new',
        photos: [],
        listingType: 'sale',
        salePrice: 800,
        totalQuantity: 1,
      });
    expect(noPhotoRes.status).toBe(400);
    expect(noPhotoRes.body.message).toMatch(/photo/i);
  });

  test('Pending listing hidden until admin approval; qty edit preserves approved; substantive edit resets pending', async () => {
    const uno = compMap.get('arduino-uno-r3');

    const createRes = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        componentId: String(uno._id),
        title: 'Arduino Uno R3 Clean Board',
        description: 'Well maintained board used in 3rd semester microprocessor lab.',
        condition: 'like_new',
        photos: SAMPLE_PHOTOS,
        listingType: 'sale',
        salePrice: 900,
        totalQuantity: 3,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('pending');
    const listingId = createRes.body.data._id;

    // Hidden from public catalog before approval (REQ-8)
    const publicBefore = await request(app).get('/api/v1/listings');
    expect(publicBefore.body.data).toHaveLength(0);

    // Admin approves
    const modRes = await request(app)
      .patch(`/api/v1/admin/listings/${listingId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'approve', reason: 'Looks good' });
    expect(modRes.status).toBe(200);
    expect(modRes.body.data.status).toBe('approved');

    // Now visible and searchable with filters
    const publicAfter = await request(app).get('/api/v1/listings?logicVoltage=5&interface=i2c&q=Arduino');
    expect(publicAfter.body.data).toHaveLength(1);

    // Quantity-only update keeps status 'approved'
    const qtyRes = await request(app)
      .patch(`/api/v1/listings/${listingId}`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ totalQuantity: 5 });
    expect(qtyRes.status).toBe(200);
    expect(qtyRes.body.data.status).toBe('approved');
    expect(qtyRes.body.resetToPending).toBe(false);

    // Substantive edit resets status to 'pending'
    const subRes = await request(app)
      .patch(`/api/v1/listings/${listingId}`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ salePrice: 850 });
    expect(subRes.status).toBe(200);
    expect(subRes.body.data.status).toBe('pending');
    expect(subRes.body.resetToPending).toBe(true);
  });

  test('Blocks damaged condition and mains-voltage modules (REQ-52)', async () => {
    const uno = compMap.get('arduino-uno-r3');
    const mains = await Component.findOne({ slug: 'ssr-220v-ac-restricted' });

    const damagedRes = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        componentId: String(uno._id),
        title: 'Arduino Damaged',
        description: 'Testing damaged condition rejection.',
        condition: 'damaged',
        photos: SAMPLE_PHOTOS,
        listingType: 'sale',
        salePrice: 300,
        totalQuantity: 1,
      });
    expect(damagedRes.status).toBe(400);

    const mainsRes = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        componentId: String(mains._id),
        title: 'Relay Module',
        description: 'Testing mains voltage restriction.',
        condition: 'new',
        photos: SAMPLE_PHOTOS,
        listingType: 'sale',
        salePrice: 400,
        totalQuantity: 1,
      });
    expect(mainsRes.status).toBe(400);

    const kwRes = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        componentId: String(uno._id),
        title: 'Swollen LiPo battery bundle',
        description: 'Comes with board and slightly puffed battery pack.',
        condition: 'fair',
        photos: SAMPLE_PHOTOS,
        listingType: 'sale',
        salePrice: 400,
        totalQuantity: 1,
      });
    expect(kwRes.status).toBe(400);
  });

  test('Seller can submit component request for missing catalog item (REQ-9)', async () => {
    const reqRes = await request(app)
      .post('/api/v1/components/requests')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        name: 'VL53L0X Time-of-Flight Sensor',
        category: 'Sensor',
        datasheetUrl: 'https://www.st.com/resource/en/datasheet/vl53l0x.pdf',
      });
    expect(reqRes.status).toBe(201);
    expect(reqRes.body.data.status).toBe('pending');
  });
});
