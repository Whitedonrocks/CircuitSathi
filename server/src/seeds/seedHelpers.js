const bcrypt = require('bcryptjs');
const {
  User,
  Component,
  Listing,
  Kit,
  PlatformSettings,
} = require('../models');
const { COMPONENTS_DATA } = require('./componentsData');
const env = require('../config/env');
const { evaluateKitCompatibility } = require('../modules/compatibility');

async function seedSettings() {
  return PlatformSettings.findOneAndUpdate(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        commissionRatePercent: 5,
        lateFeeMultiplier: 1.5,
        maxLateFeePercentOfDeposit: 100,
        disputeWindowDays: 3,
        reservationTimeoutMinutes: 15,
        sellerAcceptTimeoutHours: 48,
        lostItemGraceDays: 7,
      },
    },
    { upsert: true, new: true }
  );
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL || 'admin@circuitsathi.edu.np';
  const password = process.env.ADMIN_PASSWORD || 'Admin@1234';
  let admin = await User.findOne({ email });
  if (!admin) {
    const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
    admin = await User.create({
      name: 'CircuitSathi Admin',
      email,
      phone: '9800000000',
      passwordHash,
      role: 'admin',
      isVerified: true,
    });
  }
  return admin;
}

async function seedComponents() {
  const map = new Map();
  for (const data of COMPONENTS_DATA) {
    const doc = await Component.findOneAndUpdate(
      { slug: data.slug },
      { $set: data },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    map.set(doc.slug, doc);
  }
  return map;
}

async function seedDemoData() {
  const componentMap = await seedComponents();

  async function upsertStudent(name, email, phone) {
    let user = await User.findOne({ email });
    if (!user) {
      const passwordHash = await bcrypt.hash('Student@123', env.bcryptRounds);
      user = await User.create({
        name,
        email,
        phone,
        passwordHash,
        role: 'user',
        isVerified: true,
      });
    }
    return user;
  }

  const aarav = await upsertStudent('Aarav Sharma', 'aarav@student.edu.np', '9841000001');
  const sita = await upsertStudent('Sita Gurung', 'sita@student.edu.np', '9841000002');

  const listingSeeds = [
    {
      sellerId: aarav._id,
      slug: 'arduino-uno-r3',
      title: 'Arduino Uno R3 (USB Cable Included)',
      description: 'Original-spec ATmega328P board used for one semester IoT lab. Fully tested on all GPIO and analog pins.',
      condition: 'like_new',
      listingType: 'both',
      salePrice: 850,
      dailyRate: 45,
      deposit: 500,
      maxRentalDays: 30,
      totalQuantity: 4,
      availableQuantity: 4,
      status: 'approved',
      avgRating: 4.8,
      reviewCount: 4,
    },
    {
      sellerId: sita._id,
      slug: 'esp32-devkit-v1',
      title: 'ESP32 DevKit V1 30-Pin Wi-Fi Board',
      description: 'Great for MQTT & Firebase semester projects. Clean header pins.',
      condition: 'new',
      listingType: 'both',
      salePrice: 750,
      dailyRate: 40,
      deposit: 450,
      maxRentalDays: 30,
      totalQuantity: 5,
      availableQuantity: 5,
      status: 'approved',
      avgRating: 4.9,
      reviewCount: 5,
    },
    {
      sellerId: aarav._id,
      slug: 'nodemcu-esp8266',
      title: 'NodeMCU ESP8266 CP2102',
      description: 'Tested Wi-Fi microcontroller ideal for Blynk and ThingSpeak prototypes.',
      condition: 'good',
      listingType: 'sale',
      salePrice: 480,
      totalQuantity: 3,
      availableQuantity: 3,
      status: 'approved',
    },
    {
      sellerId: sita._id,
      slug: 'raspberry-pi-pico',
      title: 'Raspberry Pi Pico (Headers Soldered)',
      description: 'RP2040 board pre-flashed with MicroPython firmware.',
      condition: 'like_new',
      listingType: 'both',
      salePrice: 680,
      dailyRate: 35,
      deposit: 400,
      maxRentalDays: 45,
      totalQuantity: 2,
      availableQuantity: 2,
      status: 'approved',
    },
    {
      sellerId: aarav._id,
      slug: 'dht22-am2302',
      title: 'DHT22 Precision Temp & Humidity Sensor',
      description: 'Accurate readings verified against room hygrometer.',
      condition: 'like_new',
      listingType: 'sale',
      salePrice: 420,
      totalQuantity: 6,
      availableQuantity: 6,
      status: 'approved',
      avgRating: 4.6,
      reviewCount: 2,
    },
    {
      sellerId: sita._id,
      slug: 'hc-sr04-ultrasonic',
      title: 'HC-SR04 Ultrasonic Sensor Pack',
      description: 'Clean ultrasonic distance sensor for robotics and smart-bin projects.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 180,
      totalQuantity: 10,
      availableQuantity: 10,
      status: 'approved',
    },
    {
      sellerId: aarav._id,
      slug: 'mpu6050-imu',
      title: 'MPU6050 6-Axis Gyro/Accelerometer Module',
      description: 'Ready for drone stabilizer or gesture-control projects (headers soldered).',
      condition: 'good',
      listingType: 'both',
      salePrice: 320,
      dailyRate: 20,
      deposit: 200,
      maxRentalDays: 21,
      totalQuantity: 3,
      availableQuantity: 3,
      status: 'approved',
    },
    {
      sellerId: sita._id,
      slug: 'bmp280-pressure',
      title: 'BMP280 Barometric Pressure Sensor',
      description: 'Compact 3.3V I2C altitude and pressure sensor.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 280,
      totalQuantity: 5,
      availableQuantity: 5,
      status: 'approved',
    },
    {
      sellerId: aarav._id,
      slug: 'ssd1306-oled-i2c',
      title: '0.96" SSD1306 I2C OLED Display (Blue/Yellow)',
      description: 'Sharp 128x64 display, zero burn-in.',
      condition: 'like_new',
      listingType: 'sale',
      salePrice: 360,
      totalQuantity: 4,
      availableQuantity: 4,
      status: 'approved',
    },
    {
      sellerId: sita._id,
      slug: 'sg90-micro-servo',
      title: 'SG90 9g Micro Servo (with Horns)',
      description: 'Smooth 180-degree micro servo for pan-tilt and robotics.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 210,
      totalQuantity: 8,
      availableQuantity: 8,
      status: 'approved',
    },
    {
      sellerId: aarav._id,
      slug: 'logic-level-shifter-4ch',
      title: '4-Channel Bidirectional Logic Level Shifter',
      description: 'Essential 3.3V ↔ 5V converter when pairing ESP32/Pico with 5V sensors.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 120,
      totalQuantity: 12,
      availableQuantity: 12,
      status: 'approved',
    },
    {
      sellerId: sita._id,
      slug: 'mb102-breadboard-830',
      title: 'MB102 830-Point Breadboard + Jumper Pack',
      description: 'Clean prototyping breadboard suitable for microcontroller labs.',
      condition: 'good',
      listingType: 'both',
      salePrice: 260,
      dailyRate: 15,
      deposit: 150,
      maxRentalDays: 30,
      totalQuantity: 5,
      availableQuantity: 5,
      status: 'approved',
    },
    // 2 Pending listings for Admin Moderation Queue
    {
      sellerId: aarav._id,
      slug: 'l298n-motor-driver',
      title: 'L298N Motor Driver Board (Pending Review)',
      description: 'Used in line-follower bot competition. Terminals intact.',
      condition: 'good',
      listingType: 'sale',
      salePrice: 290,
      totalQuantity: 2,
      availableQuantity: 2,
      status: 'pending',
    },
    {
      sellerId: sita._id,
      slug: 'rc522-rfid-spi',
      title: 'RC522 RFID Module + 2 Key Tags (Pending Review)',
      description: 'Complete attendance system kit reader with SPI header.',
      condition: 'like_new',
      listingType: 'rent',
      dailyRate: 25,
      deposit: 250,
      maxRentalDays: 20,
      totalQuantity: 3,
      availableQuantity: 3,
      status: 'pending',
    },
  ];

  for (const seed of listingSeeds) {
    const comp = componentMap.get(seed.slug);
    if (!comp) continue;
    const defaultPhotos = comp.imageUrl ? [{ url: comp.imageUrl, publicId: comp.slug }] : [];
    const doc = await Listing.findOneAndUpdate(
      { sellerId: seed.sellerId, title: seed.title },
      {
        $setOnInsert: {
          sellerId: seed.sellerId,
          componentId: comp._id,
          title: seed.title,
          description: seed.description,
          condition: seed.condition,
          photos: defaultPhotos,
          listingType: seed.listingType,
          salePrice: seed.salePrice ?? null,
          dailyRate: seed.dailyRate ?? null,
          deposit: seed.deposit ?? null,
          maxRentalDays: seed.maxRentalDays ?? null,
          totalQuantity: seed.totalQuantity,
          availableQuantity: seed.availableQuantity,
          status: seed.status,
          avgRating: seed.avgRating || 0,
          reviewCount: seed.reviewCount || 0,
        },
      },
      { upsert: true, new: true }
    );
    // Backfill or sync local component photo on previously seeded demo listings
    const needsPhotoSync =
      (!doc.photos || doc.photos.length === 0) ||
      (doc.photos.length === 1 &&
        doc.photos[0].publicId === comp.slug &&
        doc.photos[0].url !== comp.imageUrl);
    if (needsPhotoSync && defaultPhotos.length > 0) {
      doc.photos = defaultPhotos;
      await doc.save();
    }
    // Keep seeded dual-mode flag & sale price in sync on previously seeded demo listings
    if (
      seed.slug === 'raspberry-pi-pico' &&
      seed.listingType === 'both' &&
      doc.listingType === 'rent'
    ) {
      doc.listingType = 'both';
      doc.salePrice = seed.salePrice;
      await doc.save();
    }
  }

  // 2 sample saved kits
  const uno = componentMap.get('arduino-uno-r3');
  const esp32 = componentMap.get('esp32-devkit-v1');
  const dht22 = componentMap.get('dht22-am2302');
  const oled = componentMap.get('ssd1306-oled-i2c');
  const hcsr04 = componentMap.get('hc-sr04-ultrasonic');
  const bmp280 = componentMap.get('bmp280-pressure');
  const breadboard = componentMap.get('mb102-breadboard-830');

  if (uno && dht22 && oled && breadboard) {
    const report = evaluateKitCompatibility(uno.toObject(), [
      { component: dht22.toObject(), quantity: 1 },
      { component: oled.toObject(), quantity: 1 },
      { component: breadboard.toObject(), quantity: 1 },
    ]);
    await Kit.findOneAndUpdate(
      { userId: aarav._id, title: 'Smart Room Monitor (Uno)' },
      {
        $setOnInsert: {
          userId: aarav._id,
          title: 'Smart Room Monitor (Uno)',
          description: 'Temperature/humidity station with 0.96" OLED display.',
          boardComponentId: uno._id,
          items: [
            { componentId: dht22._id, quantity: 1 },
            { componentId: oled._id, quantity: 1 },
            { componentId: breadboard._id, quantity: 1 },
          ],
          lastCompatibilitySummary: { overallStatus: report.overallStatus, checkedAt: new Date() },
        },
      },
      { upsert: true }
    );
  }

  if (esp32 && bmp280 && hcsr04) {
    const report = evaluateKitCompatibility(esp32.toObject(), [
      { component: bmp280.toObject(), quantity: 1 },
      { component: hcsr04.toObject(), quantity: 1 },
    ]);
    await Kit.findOneAndUpdate(
      { userId: sita._id, title: 'ESP32 Flood & Weather Node (Needs Shifter)' },
      {
        $setOnInsert: {
          userId: sita._id,
          title: 'ESP32 Flood & Weather Node (Needs Shifter)',
          description: 'Notice HC-SR04 5V echo flags voltage mismatch on 3.3V ESP32!',
          boardComponentId: esp32._id,
          items: [
            { componentId: bmp280._id, quantity: 1 },
            { componentId: hcsr04._id, quantity: 1 },
          ],
          lastCompatibilitySummary: { overallStatus: report.overallStatus, checkedAt: new Date() },
        },
      },
      { upsert: true }
    );
  }

  return { aarav, sita };
}

module.exports = {
  seedSettings,
  seedAdmin,
  seedComponents,
  seedDemoData,
};
