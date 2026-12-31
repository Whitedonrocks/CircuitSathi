const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  allowDemoReset: process.env.ALLOW_DEMO_RESET === 'true',
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  apiUrl: process.env.API_URL || 'http://localhost:5000',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/circuitsathi',

  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'dev_circuitsathi_access_secret_change_in_prod_32chars',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'dev_circuitsathi_refresh_secret_change_in_prod_32chars',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  bcryptRounds: process.env.NODE_ENV === 'test' ? 6 : 12,

  esewa: {
    productCode: process.env.ESEWA_PRODUCT_CODE || 'EPAYTEST',
    secretKey: process.env.ESEWA_SECRET_KEY || '8gBm/:&EnhH.1/q',
    formUrl: process.env.ESEWA_FORM_URL || 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
    statusUrl:
      process.env.ESEWA_STATUS_URL || 'https://rc-epay.esewa.com.np/api/epay/transaction/status/',
  },

  khalti: {
    baseUrl: (process.env.KHALTI_BASE_URL || 'https://dev.khalti.com/api/v2').replace(/\/+$/, ''),
    secretKey: process.env.KHALTI_SECRET_KEY || '',
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'CircuitSathi <noreply@circuitsathi.edu.np>',
  },

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },

  uploadsDir: path.resolve(__dirname, '../../uploads'),
};

function validateProdEnv() {
  if (!env.isProd) return;
  const errors = [];
  if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.length < 32 || process.env.JWT_ACCESS_SECRET.startsWith('dev_')) {
    errors.push('JWT_ACCESS_SECRET must be a strong secret of at least 32 characters in production.');
  }
  if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET.length < 32 || process.env.JWT_REFRESH_SECRET.startsWith('dev_')) {
    errors.push('JWT_REFRESH_SECRET must be a strong secret of at least 32 characters in production.');
  }
  if (!process.env.MONGO_URI || /127\.0\.0\.1|localhost/i.test(process.env.MONGO_URI)) {
    errors.push('MONGO_URI must point to a managed production MongoDB cluster (e.g. MongoDB Atlas).');
  }
  if (errors.length > 0) {
    throw new Error(`Invalid production environment:\n- ${errors.join('\n- ')}`);
  }
}

env.validateProdEnv = validateProdEnv;
module.exports = env;
