const mongoose = require('mongoose');
const env = require('./env');

let supportsTransactions = null;

async function detectTransactionSupport() {
  try {
    const admin = mongoose.connection.db.admin();
    const status = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(status.setName || status.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }
  return supportsTransactions;
}

async function connectDB(uri = env.mongoUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  await detectTransactionSupport();
  if (!env.isTest) {
    console.log(
      `[db] Connected to MongoDB (${supportsTransactions ? 'replica-set transactions enabled' : 'standalone mode: atomic conditional updates'})`
    );
  }
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  supportsTransactions = null;
}

/**
 * Runs fn(session) inside a MongoDB ACID transaction when connected to a replica set
 * (e.g. MongoDB Atlas). On standalone local mongod, runs fn(null) cleanly so callers
 * rely on atomic conditional findOneAndUpdate + compensating rollback.
 */
async function runInTransaction(fn) {
  if (supportsTransactions === null && mongoose.connection.readyState === 1) {
    await detectTransactionSupport();
  }
  if (!supportsTransactions) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
  runInTransaction,
  isTransactionSupported: () => Boolean(supportsTransactions),
};
