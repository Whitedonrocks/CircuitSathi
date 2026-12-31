const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { sendMail } = require('../config/mailer');
const { User, Otp } = require('../models');
const ApiError = require('../utils/ApiError');
const { sha256, generateOtp } = require('../utils/crypto');

const OTP_TTL_MS = 10 * 60 * 1000; // 10 min
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 sec
const LOGIN_MAX_FAILS = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000; // 15 min

function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, tv: user.tokenVersion },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: String(user._id), tv: user.tokenVersion, type: 'refresh' },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

function refreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  };
}

async function issueAndSendOtp(email, purpose) {
  const existing = await Otp.findOne({ email, purpose });
  if (existing && Date.now() - existing.lastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt.getTime())) / 1000);
    throw new ApiError(429, `Please wait ${waitSec}s before requesting a new OTP.`);
  }

  const otp = generateOtp(6);
  const codeHash = sha256(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await Otp.findOneAndUpdate(
    { email, purpose },
    { codeHash, attempts: 0, lastSentAt: new Date(), expiresAt },
    { upsert: true, new: true }
  );

  const subject =
    purpose === 'verify_email'
      ? 'Verify your CircuitSathi account'
      : 'CircuitSathi Password Reset Code';
  const text = `Your CircuitSathi verification code is: ${otp}\n\nThis code expires in 10 minutes. Do not share it with anyone.`;

  await sendMail({ to: email, subject, text, meta: { otp, purpose } });
  return { expiresAt };
}

async function verifyOtpCode(email, purpose, otpInput) {
  const record = await Otp.findOne({ email, purpose });
  if (!record || record.expiresAt.getTime() < Date.now()) {
    throw new ApiError(400, 'OTP is invalid or has expired. Please request a new code.');
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    throw new ApiError(429, 'Maximum OTP attempts exceeded. Please request a new code.');
  }

  if (sha256(otpInput) !== record.codeHash) {
    record.attempts += 1;
    await record.save();
    throw new ApiError(400, `Invalid OTP code. ${Math.max(0, OTP_MAX_ATTEMPTS - record.attempts)} attempts remaining.`);
  }

  await Otp.deleteOne({ _id: record._id });
  return true;
}

async function register({ name, email, phone, password }) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }
  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  const user = await User.create({
    name,
    email,
    phone,
    passwordHash,
    role: 'user',
    isVerified: false,
  });
  await issueAndSendOtp(email, 'verify_email');
  return { user: user.toJSON(), message: 'Registration successful. Check your email for the 6-digit OTP.' };
}

async function verifyEmailOtp({ email, otp }) {
  const user = await User.findOne({ email, deletedAt: null });
  if (!user) throw new ApiError(404, 'Account not found.');
  if (user.isVerified) {
    return { user: user.toJSON(), alreadyVerified: true };
  }
  await verifyOtpCode(email, 'verify_email', otp);
  user.isVerified = true;
  await user.save();
  return { user: user.toJSON() };
}

async function resendOtp({ email, purpose }) {
  const user = await User.findOne({ email, deletedAt: null });
  if (!user) {
    // Avoid leaking account existence on reset_password
    if (purpose === 'reset_password') return { sent: true };
    throw new ApiError(404, 'Account not found.');
  }
  if (purpose === 'verify_email' && user.isVerified) {
    throw new ApiError(400, 'This account is already verified.');
  }
  const result = await issueAndSendOtp(email, purpose);
  return { sent: true, expiresAt: result.expiresAt };
}

async function login({ email, password }) {
  const user = await User.findOne({ email, deletedAt: null }).select('+passwordHash +refreshTokenHash');
  if (!user) throw new ApiError(401, 'Invalid email or password.');

  if (user.isLocked()) {
    const mins = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
    throw new ApiError(423, `Account temporarily locked due to repeated failed attempts. Try again in ${mins} minute(s).`);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= LOGIN_MAX_FAILS) {
      user.lockUntil = new Date(Date.now() + LOGIN_LOCK_MS);
    }
    await user.save();
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isVerified) {
    throw new ApiError(403, 'Please verify your email address with the OTP before logging in.');
  }
  if (user.isSuspended) {
    throw new ApiError(403, `Account suspended: ${user.suspensionReason || 'Policy violation'}`);
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = sha256(refreshToken);
  await user.save();

  return { user: user.toJSON(), accessToken, refreshToken };
}

async function refreshSession(refreshToken) {
  if (!refreshToken) {
    throw new ApiError(401, 'Refresh token missing.');
  }
  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token.');
  }

  const user = await User.findOne({ _id: payload.sub, deletedAt: null }).select('+refreshTokenHash');
  if (!user || !user.refreshTokenHash) {
    throw new ApiError(401, 'Session revoked. Please log in again.');
  }
  if (user.tokenVersion !== payload.tv || user.refreshTokenHash !== sha256(refreshToken)) {
    throw new ApiError(401, 'Refresh token is no longer valid.');
  }
  if (user.isSuspended) {
    throw new ApiError(403, `Account suspended: ${user.suspensionReason || 'Policy violation'}`);
  }

  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  user.refreshTokenHash = sha256(newRefreshToken);
  await user.save();

  return { user: user.toJSON(), accessToken: newAccessToken, refreshToken: newRefreshToken };
}

async function logout(userId) {
  await User.findByIdAndUpdate(userId, {
    $set: { refreshTokenHash: null },
    $inc: { tokenVersion: 1 },
  });
}

async function forgotPassword({ email }) {
  const user = await User.findOne({ email, deletedAt: null });
  if (user) {
    await issueAndSendOtp(email, 'reset_password');
  }
  return { message: 'If an account exists for that email, a password reset code has been sent.' };
}

async function resetPassword({ email, otp, newPassword }) {
  const user = await User.findOne({ email, deletedAt: null }).select('+passwordHash +refreshTokenHash');
  if (!user) throw new ApiError(400, 'OTP is invalid or has expired.');
  await verifyOtpCode(email, 'reset_password', otp);
  user.passwordHash = await bcrypt.hash(newPassword, env.bcryptRounds);
  user.refreshTokenHash = null;
  user.tokenVersion += 1;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  await user.save();
  return { message: 'Password reset successful. Please log in with your new password.' };
}

module.exports = {
  register,
  verifyEmailOtp,
  resendOtp,
  login,
  refreshSession,
  logout,
  forgotPassword,
  resetPassword,
  refreshCookieOptions,
  signAccessToken,
};
