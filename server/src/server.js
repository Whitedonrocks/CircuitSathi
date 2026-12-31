const app = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { startCronJobs } = require('./jobs/backgroundJobs');

async function bootstrap() {
  await connectDB();
  startCronJobs();
  app.listen(env.port, () => {
    console.log(`[server] CircuitSathi API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

bootstrap().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
