const { connectDB, disconnectDB } = require('../config/db');
const { seedSettings, seedAdmin, seedDemoData } = require('./seedHelpers');

(async () => {
  try {
    await connectDB();
    await seedSettings();
    await seedAdmin();
    const { aarav, sita, kiran } = await seedDemoData();
    console.log(`[seed:demo] Demo students ready: ${aarav.email}, ${sita.email}, ${kiran.email} (0 listings)`);
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[seed:demo] Failed:', err);
    await disconnectDB();
    process.exit(1);
  }
})();
