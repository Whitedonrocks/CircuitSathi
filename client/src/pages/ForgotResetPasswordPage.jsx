import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { usePageTitle } from '../hooks/usePageTitle';

const RESEND_COOLDOWN_SEC = 60;

export default function ForgotResetPasswordPage() {
  usePageTitle('Reset Password');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldown, setCooldown] = useState(0);

  const startCooldown = (seconds) => {
    const sec = Math.max(0, Math.ceil(Number(seconds) || 0));
    setCooldownUntil(sec > 0 ? Date.now() + sec * 1000 : 0);
    setCooldown(sec);
  };

  useEffect(() => {
    if (!cooldownUntil) return undefined;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldown(remaining);
      if (remaining <= 0) {
        setCooldownUntil(0);
      }
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.forgotPassword({ email: email.trim() });
      startCooldown(RESEND_COOLDOWN_SEC);
      showToast('If an account exists, a reset code was sent.', 'info');
      setStep(2);
    } catch (err) {
      const msg = getErrorMessage(err);
      showToast(msg, 'error');
      if (err?.response?.status === 429) {
        const match = msg.match(/(\d+)\s*s/i);
        if (match) startCooldown(Number(match[1]));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      showToast('Please enter your email address first.', 'warning');
      return;
    }
    setResending(true);
    try {
      await authApi.resendOtp({ email: trimmedEmail, purpose: 'reset_password' });
      startCooldown(RESEND_COOLDOWN_SEC);
      showToast('If an account exists, a new reset OTP has been sent (check server console in dev).', 'info');
    } catch (err) {
      const msg = getErrorMessage(err);
      showToast(msg, 'error');
      if (err?.response?.status === 429) {
        const match = msg.match(/(\d+)\s*s/i);
        if (match) startCooldown(Number(match[1]));
      }
    } finally {
      setResending(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.resetPassword({ email: email.trim(), otp, newPassword });
      showToast('Password updated! Please log in.', 'success');
      navigate('/login');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-3xl bg-base-100 shadow-lg p-7 sm:p-8 space-y-5">
        <div className="text-center">
          <h1 className="font-display text-2xl font-bold">Reset Password</h1>
          <p className="text-xs text-base-content/70 mt-1">
            {step === 1
              ? 'Enter your email to receive a 6-digit password reset OTP.'
              : 'Enter the 6-digit OTP code (valid 10 minutes) and your new password.'}
          </p>
        </div>
        {step === 1 ? (
          <form onSubmit={handleRequestOtp} className="space-y-3.5">
            <input
              type="email"
              required
              placeholder="Your account email"
              className="input input-sm input-bordered w-full rounded-xl bg-base-200/40"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" className="btn-arch-solid w-full justify-center !py-2.5" disabled={loading}>
              {loading ? 'Sending...' : 'Send Reset OTP'}
            </button>
          </form>
        ) : (
          <div className="space-y-3.5">
            <form onSubmit={handleReset} className="space-y-3.5">
              <input
                required
                pattern="\d{6}"
                maxLength={6}
                placeholder="6-digit OTP"
                className="input input-sm input-bordered w-full rounded-xl bg-base-200/40 font-mono text-center tracking-widest"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="New password (min 8 chars)"
                className="input input-sm input-bordered w-full rounded-xl bg-base-200/40"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <button type="submit" className="btn-arch-solid w-full justify-center !py-2.5" disabled={loading}>
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending || cooldown > 0}
              className="btn btn-ghost btn-xs mx-auto block tabular-nums disabled:opacity-60"
            >
              {resending ? 'Sending OTP...' : cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
