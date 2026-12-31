const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');

function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

async function resolveUserFromToken(token) {
  const payload = jwt.verify(token, env.jwtAccessSecret);
  const user = await User.findOne({ _id: payload.sub, deletedAt: null });
  if (!user) throw new ApiError(401, 'Account not found.');
  if (user.tokenVersion !== payload.tv) {
    throw new ApiError(401, 'Session has been revoked. Please log in again.');
  }
  if (user.isSuspended) {
    throw new ApiError(403, `Account suspended: ${user.suspensionReason || 'Policy violation'}`);
  }
  if (!user.isVerified) {
    throw new ApiError(403, 'Please verify your email address first.');
  }
  return user;
}

async function authenticate(req, _res, next) {
  try {
    const token = extractBearer(req);
    if (!token) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    req.user = await resolveUserFromToken(token);
    return next();
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    return next(new ApiError(401, 'Invalid or expired access token.'));
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearer(req);
    if (token) {
      req.user = await resolveUserFromToken(token);
    }
  } catch {
    req.user = null;
  }
  next();
}

function requireAdmin(req, _res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new ApiError(403, 'Admin privileges required (REQ-63).'));
  }
  return next();
}

module.exports = { authenticate, optionalAuth, requireAdmin };
