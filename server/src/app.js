const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const env = require('./config/env');
const { sanitizeRequest } = require('./middlewares/sanitize');
const { apiLimiter } = require('./middlewares/rateLimit');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const apiRoutes = require('./routes/apiRoutes');
const sitemapRoutes = require('./routes/sitemapRoutes');

const app = express();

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
  app.use(morgan('dev'));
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

// Versioned REST API
app.use('/api/v1', apiLimiter, apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
