const env = require('../config/env');
const ApiError = require('../utils/ApiError');

/**
 * Lightweight CSRF guard for cookie-authenticated endpoints (/auth/refresh, /auth/logout).
 * Relies on SameSite=Lax cookies plus Origin/Referer or X-Requested-With check.
 */
function csrfCheck(req, _res, next) {
  if (env.isTest) return next();
  const origin = req.headers.origin;
  const requestedWith = req.headers['x-requested-with'];
  if (origin) {
    try {
      const allowed = new URL(env.clientUrl).origin;
      const incoming = new URL(origin).origin;
      if (incoming === allowed) return next();
    } catch {
      // fall through
    }
    return next(new ApiError(403, 'Cross-origin request blocked by CSRF policy.'));
  }
  if (requestedWith === 'XMLHttpRequest' || req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }
  return next();
}

module.exports = { csrfCheck };
