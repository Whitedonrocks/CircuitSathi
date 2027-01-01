import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { usePageTitle } from '../hooks/usePageTitle';

const RESEND_COOLDOWN_SEC = 60;

export default function VerifyOtpPage() {
  usePageTitle('Verify Email OTP');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(() => {
    const sentAt = location.state?.otpSentAt;
    if (sentAt && Date.now() - sentAt < RESEND_COOLDOWN_SEC * 1000) {
      return sentAt + RESEND_COOLDOWN_SEC * 1000;
    }
    return 0;
  });
  const [cooldown, setCooldown] = useState(() => {
    const sentAt = location.state?.otpSentAt;
    if (sentAt && Date.now() - sentAt < RESEND_COOLDOWN_SEC * 1000) {
      return Math.max(0, Math.ceil((sentAt + RESEND_COOLDOWN_SEC * 1000 - Date.now()) / 1000));
    }
    return 0;
  });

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

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.verifyOtp({ email, otp });
      showToast('Email verified! You can now log in.', 'success');
      navigate('/login', { state: location.state });
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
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
      await authApi.resendOtp({ email: trimmedEmail, purpose: 'verify_email' });
      startCooldown(RESEND_COOLDOWN_SEC);
      showToast('A new OTP has been sent (check server console in dev).', 'info');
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

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-3xl bg-base-100 shadow-lg p-7 sm:p-8 space-y-5">
        <div className="text-center">
          <h1 className="font-display text-2xl font-bold">Verify Your Email</h1>
          <p className="text-xs text-base-content/70 mt-1">
            Enter the 6-digit OTP code (valid 10 minutes, max 5 attempts). In dev without SMTP, check the backend console.
          </p>
        </div>
        <form onSubmit={handleVerify} className="space-y-3.5">
          <input
            type="email"
            required
            placeholder="Email address"
            className="input input-sm input-bordered w-full rounded-xl bg-base-200/40"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            required
            pattern="\d{6}"
            maxLength={6}
            placeholder="6-digit OTP"
            className="input input-sm input-bordered w-full rounded-xl bg-base-200/40 text-center tracking-widest font-mono"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
          />
          <button type="submit" className="btn-arch-solid w-full justify-center !py-2.5" disabled={loading}>
            {loading ? 'Verifying...' : 'Verify Account'}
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
    </div>
  );
}
