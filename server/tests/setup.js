process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../src/config/db');
const { clearOutbox } = require('../src/config/mailer');

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/circuitsathi_test';

async function connectTestDB() {
  await connectDB(TEST_MONGO_URI);
}

async function clearTestDB() {
  clearOutbox();
  const collections = await mongoose.connection.db.collections();
  for (const col of collections) {
    await col.deleteMany({});
  }
}

async function closeTestDB() {
  await disconnectDB();
}

module.exports = { connectTestDB, clearTestDB, closeTestDB };
