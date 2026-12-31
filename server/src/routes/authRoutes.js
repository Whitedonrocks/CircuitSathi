const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');
const { csrfCheck } = require('../middlewares/csrf');
const { authLimiter } = require('../middlewares/rateLimit');
const { validate } = require('../middlewares/validate');
const v = require('../validators');

const router = express.Router();

router.post('/register', authLimiter, validate(v.registerSchema), authController.register);
router.post('/verify-otp', authLimiter, validate(v.verifyOtpSchema), authController.verifyOtp);
router.post('/resend-otp', authLimiter, validate(v.resendOtpSchema), authController.resendOtp);
router.post('/login', authLimiter, validate(v.loginSchema), authController.login);
router.post('/refresh', csrfCheck, authController.refresh);
router.post('/logout', csrfCheck, authenticate, authController.logout);
router.post('/forgot-password', authLimiter, validate(v.forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password', authLimiter, validate(v.resetPasswordSchema), authController.resetPassword);
router.get('/me', authenticate, authController.getMe);
router.patch('/me', authenticate, validate(v.updateProfileSchema), authController.updateMe);

module.exports = router;
