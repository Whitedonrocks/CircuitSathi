const request = require('supertest');
const app = require('../../src/app');
const { getOutbox } = require('../../src/config/mailer');
const { connectTestDB, clearTestDB, closeTestDB } = require('../setup');
const { User, Otp } = require('../../src/models');

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

describe('Auth Integration (REQ-1 to REQ-4, REQ-55, REQ-58)', () => {
  test('Full lifecycle: register -> OTP verify -> login -> refresh -> logout revocation -> reset password', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Bikash Tamang',
      email: 'bikash@student.edu.np',
      phone: '9841234567',
      password: 'Password@123',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.passwordHash).toBeUndefined();

    // Unverified user cannot log in
    const unverifiedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'bikash@student.edu.np',
      password: 'Password@123',
    });
    expect(unverifiedLogin.status).toBe(403);

    // Grab OTP from dev outbox
    const otpMsg = getOutbox().find((m) => m.to === 'bikash@student.edu.np' && m.meta.purpose === 'verify_email');
    expect(otpMsg).toBeTruthy();

    const verifyRes = await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'bikash@student.edu.np',
      otp: otpMsg.meta.otp,
    });
    expect(verifyRes.status).toBe(200);

    // Login
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: 'bikash@student.edu.np',
      password: 'Password@123',
    });
    expect(loginRes.status).toBe(200);
    const accessToken = loginRes.body.data.accessToken;
    expect(accessToken).toBeTruthy();

    // Refresh works via HttpOnly cookie
    const refreshRes = await agent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    // Admin route rejected for regular user (REQ-63)
    const adminAttempt = await request(app)
      .get('/api/v1/admin/reports/summary')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(adminAttempt.status).toBe(403);

    // Logout increments tokenVersion and invalidates old token
    const logoutRes = await agent
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(afterLogout.status).toBe(401);

    // Password reset via OTP
    await Otp.deleteMany({});
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'bikash@student.edu.np' });
    expect(forgotRes.status).toBe(200);
    const resetMsg = getOutbox().find((m) => m.meta.purpose === 'reset_password');
    expect(resetMsg).toBeTruthy();

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      email: 'bikash@student.edu.np',
      otp: resetMsg.meta.otp,
      newPassword: 'NewPassword@456',
    });
    expect(resetRes.status).toBe(200);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'bikash@student.edu.np',
      password: 'NewPassword@456',
    });
    expect(newLogin.status).toBe(200);
  });

  test('Locks account after 5 failed login attempts (REQ-58)', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Lock Test',
      email: 'lock@student.edu.np',
      phone: '9841000099',
      password: 'Password@123',
    });
    await User.updateOne({ email: 'lock@student.edu.np' }, { isVerified: true });

    for (let i = 0; i < 5; i += 1) {
      const fail = await request(app).post('/api/v1/auth/login').send({
        email: 'lock@student.edu.np',
        password: 'WrongPassword!',
      });
      expect(fail.status).toBe(401);
    }

    const locked = await request(app).post('/api/v1/auth/login').send({
      email: 'lock@student.edu.np',
      password: 'Password@123',
    });
    expect(locked.status).toBe(423);
  });
});
