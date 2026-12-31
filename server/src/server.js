const app = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { startCronJobs } = require('./jobs/backgroundJobs');

let server = null;
let shuttingDown = false;

async function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server] Received ${signal}. Shutting down gracefully...`);
  try {
    if (server) {
      await new Promise((resolve) => server.close(() => resolve()));
    }
    await disconnectDB();
    console.log('[server] Shutdown complete.');
    process.exit(exitCode);
  } catch (err) {
    console.error('[server] Error during shutdown:', err);
    process.exit(1);
  }
}

async function bootstrap() {
  env.validateProdEnv();
  await connectDB();
  startCronJobs();
  server = app.listen(env.port, () => {
    console.log(`[server] CircuitSathi API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason);
  if (env.isProd) shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (err) => {
  console.error('[server] Uncaught exception:', err);
  shutdown('uncaughtException', 1);
});

bootstrap().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
