const { connectDB, disconnectDB } = require('../config/db');
const { seedSettings, seedAdmin, seedComponents } = require('./seedHelpers');

(async () => {
  try {
    await connectDB();
    await seedSettings();
    const admin = await seedAdmin();
    const components = await seedComponents();
    console.log(`[seed] Settings ready. Admin: ${admin.email}. Components seeded: ${components.size}`);
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[seed] Failed:', err);
    await disconnectDB();
    process.exit(1);
  }
})();
