import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { usePageTitle } from '../hooks/usePageTitle';

export default function VerifyOtpPage() {
  usePageTitle('Verify Email OTP');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.verifyOtp({ email, otp });
      showToast('Email verified! You can now log in.', 'success');
      navigate('/login');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      await authApi.resendOtp({ email, purpose: 'verify_email' });
      showToast('A new OTP has been sent (check server console in dev).', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="card bg-base-100 border border-base-300 p-6 space-y-4">
        <h1 className="text-2xl font-bold text-center">Verify Your Email</h1>
        <p className="text-xs text-center text-base-content/70">
          Enter the 6-digit OTP code (valid 10 minutes, max 5 attempts). In dev without SMTP, check the backend console.
        </p>
        <form onSubmit={handleVerify} className="space-y-3">
          <input
            type="email"
            required
            placeholder="Email address"
            className="input input-sm input-bordered w-full"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            required
            pattern="\d{6}"
            maxLength={6}
            placeholder="6-digit OTP"
            className="input input-sm input-bordered w-full text-center tracking-widest font-mono"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm w-full" disabled={loading}>
            {loading ? 'Verifying...' : 'Verify Account'}
          </button>
        </form>
        <button type="button" onClick={handleResend} className="btn btn-ghost btn-xs mx-auto">
          Resend OTP (60s cooldown)
        </button>
      </div>
    </div>
  );
}
