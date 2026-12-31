const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const env = require('./config/env');
const { sanitizeRequest } = require('./middlewares/sanitize');
const { apiLimiter } = require('./middlewares/rateLimit');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const apiRoutes = require('./routes/apiRoutes');
const sitemapRoutes = require('./routes/sitemapRoutes');
const adminService = require('./services/adminService');
const asyncHandler = require('./utils/asyncHandler');

const app = express();

// Trust upstream reverse proxy (Render, Railway, Nginx) for accurate rate-limit IPs & secure cookies
app.set('trust proxy', 1);

// Attach request correlation ID for traceability
app.use((req, res, next) => {
  const incomingId = req.headers['x-request-id'];
  req.id = typeof incomingId === 'string' && incomingId.length <= 128 ? incomingId : crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
});

// Gzip/Brotli HTTP compression
app.use(compression());

// Security headers (XSS/clickjacking/MIME sniffing mitigation)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin === env.clientUrl || !env.isProd) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

if (!env.isTest) {
  app.use(morgan(env.isProd ? 'combined' : 'dev'));
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(sanitizeRequest);

// Local disk uploads fallback (dev/test)
app.use('/uploads', express.static(env.uploadsDir));
// Local studio device images (shared with client/public/images)
app.use('/images', express.static(path.resolve(__dirname, '../../client/public/images')));

// SEO sitemap
app.use('/', sitemapRoutes);

// Dev/demo-only reset endpoint (not mounted in production unless ALLOW_DEMO_RESET=true)
if (!env.isProd || env.allowDemoReset) {
  const handleDemoReset = asyncHandler(async (_req, res) => {
    const data = await adminService.resetDemoState();
    res.json({
      success: true,
      message: 'Application state reset to original demo version.',
      data,
    });
  });
  app.get('/api/reset', handleDemoReset);
  app.post('/api/reset', handleDemoReset);
}

// Versioned REST API
app.use('/api/v1', apiLimiter, apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
