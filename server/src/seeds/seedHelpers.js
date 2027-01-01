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
  const kiran = await upsertStudent('Kiran Thapa', 'kiran@student.edu.np', '9841000003');
  const prakash = await upsertStudent('Prakash Adhikari', 'prakash@student.edu.np', '9841000004');
  const nisha = await upsertStudent('Nisha Maharjan', 'nisha@student.edu.np', '9841000005');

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
    {
      sellerId: aarav._id,
      slug: 'arduino-nano-v3',
      title: 'Arduino Nano V3 (Mini-USB, Soldered Headers)',
      description: 'Compact breadboard-friendly ATmega328P board ideal for wearable and mini-bot builds.',
      condition: 'like_new',
      listingType: 'both',
      salePrice: 520,
      dailyRate: 30,
      deposit: 300,
      maxRentalDays: 30,
      totalQuantity: 4,
      availableQuantity: 4,
      status: 'approved',
    },
    {
      sellerId: sita._id,
      slug: 'dht11-temp-humidity',
      title: 'DHT11 Temperature & Humidity Module',
      description: 'Simple 3-pin digital sensor for basic Arduino weather experiments.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 160,
      totalQuantity: 9,
      availableQuantity: 9,
      status: 'approved',
    },
    {
      sellerId: aarav._id,
      slug: 'lcd-16x2-i2c',
      title: '16x2 Character LCD with I2C Backpack',
      description: 'Green-yellow backlit LCD pre-wired with PCF8574 I2C adapter (0x27).',
      condition: 'good',
      listingType: 'both',
      salePrice: 310,
      dailyRate: 20,
      deposit: 180,
      maxRentalDays: 21,
      totalQuantity: 4,
      availableQuantity: 4,
      status: 'approved',
    },
    {
      sellerId: sita._id,
      slug: 'mq-2-gas-sensor',
      title: 'MQ-2 Gas & Smoke Detection Module',
      description: 'LPG, methane, and smoke sensor with analog & digital comparator output.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 240,
      totalQuantity: 6,
      availableQuantity: 6,
      status: 'approved',
    },
    {
      sellerId: aarav._id,
      slug: 'hc-sr501-pir',
      title: 'HC-SR501 PIR Motion Sensor',
      description: 'Adjustable sensitivity and delay passive infrared motion detector.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 190,
      totalQuantity: 7,
      availableQuantity: 7,
      status: 'approved',
    },
    {
      sellerId: sita._id,
      slug: 'ir-obstacle-sensor',
      title: 'IR Obstacle Avoidance Sensor (LM393)',
      description: 'Great for line followers, smart bins, and proximity counters.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 95,
      totalQuantity: 15,
      availableQuantity: 15,
      status: 'approved',
    },
    {
      sellerId: aarav._id,
      slug: 'ldr-light-sensor',
      title: 'LDR Light Sensor Module (Digital + Analog)',
      description: 'Ambient light detection module for automatic street-light labs.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 110,
      totalQuantity: 10,
      availableQuantity: 10,
      status: 'approved',
    },
    {
      sellerId: sita._id,
      slug: 'soil-moisture-sensor',
      title: 'Soil Moisture Sensor Probe + LM393 Board',
      description: 'Resistive probe ideal for automated irrigation & smart-farming demos.',
      condition: 'like_new',
      listingType: 'sale',
      salePrice: 150,
      totalQuantity: 6,
      availableQuantity: 6,
      status: 'approved',
    },
    {
      sellerId: aarav._id,
      slug: 'relay-5v-1ch',
      title: '5V Single-Channel Relay Module (Low-Voltage DC)',
      description: 'Optocoupled low-voltage DC relay module tested for pump & buzzer prototypes.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 145,
      totalQuantity: 8,
      availableQuantity: 8,
      status: 'approved',
    },
    {
      sellerId: sita._id,
      slug: 'sim800l-gsm-uart',
      title: 'SIM800L GSM/GPRS Module with Spring Antenna',
      description: 'UART cellular module for SMS alert & remote telemetry projects (requires external 3.7–4.2V supply).',
      condition: 'like_new',
      listingType: 'both',
      salePrice: 690,
      dailyRate: 40,
      deposit: 400,
      maxRentalDays: 30,
      totalQuantity: 2,
      availableQuantity: 2,
      status: 'approved',
    },
    {
      sellerId: aarav._id,
      slug: 'dupont-jumper-wires-40pcs',
      title: 'Dupont Jumper Wires 40-Pin Ribbon (M-F)',
      description: '20 cm flexible prototyping ribbon cables ready to split into single leads.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 130,
      totalQuantity: 14,
      availableQuantity: 14,
      status: 'approved',
    },
    // 17 additional approved listings across 4 student sellers (never kiran)
    {
      sellerId: prakash._id,
      slug: 'arduino-uno-r3',
      title: 'Arduino Uno R3 (Starter Lab Edition)',
      description: 'Dependable ATmega328P clone tested with blink, PWM, and I2C scanner sketches. Includes protective acrylic base.',
      condition: 'good',
      listingType: 'both',
      salePrice: 720,
      dailyRate: 35,
      deposit: 400,
      maxRentalDays: 30,
      totalQuantity: 6,
      availableQuantity: 6,
      status: 'approved',
      avgRating: 4.6,
      reviewCount: 3,
    },
    {
      sellerId: nisha._id,
      slug: 'esp32-devkit-v1',
      title: 'ESP32 DevKit V1 (Type-C, Pre-Tested)',
      description: 'Dual-core Wi-Fi & Bluetooth board verified with WebSocket server and Deep Sleep benchmarks.',
      condition: 'like_new',
      listingType: 'rent',
      dailyRate: 35,
      deposit: 400,
      maxRentalDays: 30,
      totalQuantity: 4,
      availableQuantity: 4,
      status: 'approved',
      avgRating: 4.7,
      reviewCount: 4,
    },
    {
      sellerId: prakash._id,
      slug: 'nodemcu-esp8266',
      title: 'NodeMCU ESP8266 Amica V2 (CH340)',
      description: 'Compact IoT board used for smart-home dashboard demos. Drivers work out of the box on Windows/Linux.',
      condition: 'like_new',
      listingType: 'both',
      salePrice: 430,
      dailyRate: 25,
      deposit: 280,
      maxRentalDays: 21,
      totalQuantity: 5,
      availableQuantity: 5,
      status: 'approved',
      avgRating: 4.5,
      reviewCount: 2,
    },
    {
      sellerId: nisha._id,
      slug: 'raspberry-pi-pico',
      title: 'Raspberry Pi Pico (Unpinned New Stock)',
      description: 'Brand-new RP2040 microcontroller board sealed in anti-static sleeve with loose header strips.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 650,
      totalQuantity: 6,
      availableQuantity: 6,
      status: 'approved',
      avgRating: 4.9,
      reviewCount: 3,
    },
    {
      sellerId: prakash._id,
      slug: 'arduino-nano-v3',
      title: 'Arduino Nano V3 (Budget Student Unit)',
      description: 'Minor cosmetic marks from breadboard insertion; UART bootloader and analog pins work perfectly.',
      condition: 'fair',
      listingType: 'sale',
      salePrice: 390,
      totalQuantity: 3,
      availableQuantity: 3,
      status: 'approved',
    },
    {
      sellerId: nisha._id,
      slug: 'l298n-motor-driver',
      title: 'L298N Dual H-Bridge Motor Driver Module',
      description: 'Drives two DC gear motors or one stepper motor cleanly. Screw terminals verified with 9V pack.',
      condition: 'new',
      listingType: 'both',
      salePrice: 280,
      dailyRate: 18,
      deposit: 160,
      maxRentalDays: 21,
      totalQuantity: 7,
      availableQuantity: 7,
      status: 'approved',
      avgRating: 4.8,
      reviewCount: 5,
    },
    {
      sellerId: prakash._id,
      slug: 'rc522-rfid-spi',
      title: 'MFRC522 13.56MHz RFID Reader + Card Set',
      description: 'SPI reader kit with one white card and one blue key fob. Ideal for attendance and access-control labs.',
      condition: 'like_new',
      listingType: 'both',
      salePrice: 310,
      dailyRate: 20,
      deposit: 200,
      maxRentalDays: 21,
      totalQuantity: 5,
      availableQuantity: 5,
      status: 'approved',
      avgRating: 4.7,
      reviewCount: 3,
    },
    {
      sellerId: nisha._id,
      slug: 'hc-sr04-ultrasonic',
      title: 'HC-SR04 Ultrasonic Distance Sensor (Pair)',
      description: 'Freshly calibrated 5V echo/trig modules suitable for obstacle-avoiding rovers and level monitors.',
      condition: 'new',
      listingType: 'rent',
      dailyRate: 12,
      deposit: 120,
      maxRentalDays: 14,
      totalQuantity: 8,
      availableQuantity: 8,
      status: 'approved',
    },
    {
      sellerId: prakash._id,
      slug: 'dht22-am2302',
      title: 'DHT22 / AM2302 Weather Node Module',
      description: 'PCB-mounted DHT22 with built-in pull-up resistor, ready to plug into ESP32 or Arduino headers.',
      condition: 'new',
      listingType: 'both',
      salePrice: 440,
      dailyRate: 25,
      deposit: 220,
      maxRentalDays: 21,
      totalQuantity: 4,
      availableQuantity: 4,
      status: 'approved',
      avgRating: 4.6,
      reviewCount: 4,
    },
    {
      sellerId: nisha._id,
      slug: 'ssd1306-oled-i2c',
      title: '0.96" SSD1306 White OLED Display (I2C 0x3C)',
      description: 'High-contrast monochrome OLED screen with clean soldered 4-pin header and zero dead pixels.',
      condition: 'new',
      listingType: 'both',
      salePrice: 380,
      dailyRate: 22,
      deposit: 200,
      maxRentalDays: 30,
      totalQuantity: 5,
      availableQuantity: 5,
      status: 'approved',
      avgRating: 4.8,
      reviewCount: 6,
    },
    {
      sellerId: prakash._id,
      slug: 'lcd-16x2-i2c',
      title: '16x2 Blue Backlight LCD + I2C Adapter',
      description: 'White-on-blue character display with contrast potentiometer tuned and tested at 0x27.',
      condition: 'like_new',
      listingType: 'sale',
      salePrice: 330,
      totalQuantity: 6,
      availableQuantity: 6,
      status: 'approved',
      avgRating: 4.5,
      reviewCount: 2,
    },
    {
      sellerId: nisha._id,
      slug: 'mpu6050-imu',
      title: 'MPU6050 GY-521 6-DOF Motion Sensor',
      description: 'Clean IMU board tested with I2Cdevlib DMP quaternion output for robotics balance demos.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 340,
      totalQuantity: 9,
      availableQuantity: 9,
      status: 'approved',
    },
    {
      sellerId: prakash._id,
      slug: 'sg90-micro-servo',
      title: 'SG90 9g Servo Motor (Student Surplus Lot)',
      description: 'Tested smooth sweep across 0–180 degrees. Great for smart door locks and radar sweep builds.',
      condition: 'good',
      listingType: 'rent',
      dailyRate: 15,
      deposit: 120,
      maxRentalDays: 14,
      totalQuantity: 10,
      availableQuantity: 10,
      status: 'approved',
    },
    {
      sellerId: nisha._id,
      slug: 'mq-2-gas-sensor',
      title: 'MQ-2 Smoke & LPG Sensor (Calibrated)',
      description: 'Pre-burned-in sensor module for reliable demo readings during viva presentations.',
      condition: 'like_new',
      listingType: 'both',
      salePrice: 260,
      dailyRate: 15,
      deposit: 150,
      maxRentalDays: 21,
      totalQuantity: 4,
      availableQuantity: 4,
      status: 'approved',
    },
    {
      sellerId: prakash._id,
      slug: 'bmp280-pressure',
      title: 'BMP280 Pressure & Altitude Breakout',
      description: 'Small footprint 3.3V sensor ideal for weather stations and drone altimeter experiments.',
      condition: 'good',
      listingType: 'rent',
      dailyRate: 15,
      deposit: 140,
      maxRentalDays: 21,
      totalQuantity: 5,
      availableQuantity: 5,
      status: 'approved',
    },
    {
      sellerId: nisha._id,
      slug: 'soil-moisture-sensor',
      title: 'Soil Moisture Sensor Kit (Smart Irrigation)',
      description: 'Corrosion-checked probe with comparator board for automated plant-watering semester builds.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 170,
      totalQuantity: 12,
      availableQuantity: 12,
      status: 'approved',
    },
    {
      sellerId: prakash._id,
      slug: 'sim800l-gsm-uart',
      title: 'SIM800L GSM Module (Lab Rental Unit)',
      description: 'Tested with Ncell/NTC 2G SIM for SMS telemetry. Includes helical antenna and quick wiring note.',
      condition: 'fair',
      listingType: 'rent',
      dailyRate: 35,
      deposit: 380,
      maxRentalDays: 21,
      totalQuantity: 2,
      availableQuantity: 2,
      status: 'approved',
      avgRating: 4.4,
      reviewCount: 2,
    },
    // 4 Pending listings for Admin Moderation Queue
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
    {
      sellerId: prakash._id,
      slug: 'esp32-devkit-v1',
      title: 'ESP32 DevKit V1 Extra Unit (Pending Review)',
      description: 'Unused spare board from capstone project, awaiting moderator check.',
      condition: 'new',
      listingType: 'sale',
      salePrice: 740,
      totalQuantity: 2,
      availableQuantity: 2,
      status: 'pending',
    },
    {
      sellerId: nisha._id,
      slug: 'hc-sr501-pir',
      title: 'HC-SR501 Motion Sensor Lot (Pending Review)',
      description: 'Two clean motion detector modules with domes intact, queued for approval.',
      condition: 'like_new',
      listingType: 'rent',
      dailyRate: 12,
      deposit: 120,
      maxRentalDays: 14,
      totalQuantity: 4,
      availableQuantity: 4,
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

  return { aarav, sita, kiran };
}

module.exports = {
  seedSettings,
  seedAdmin,
  seedComponents,
  seedDemoData,
};
