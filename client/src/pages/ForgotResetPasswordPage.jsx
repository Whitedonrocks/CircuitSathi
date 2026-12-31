import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { usePageTitle } from '../hooks/usePageTitle';

export default function ForgotResetPasswordPage() {
  usePageTitle('Reset Password');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.forgotPassword({ email });
      showToast('If an account exists, a reset code was sent.', 'info');
      setStep(2);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.resetPassword({ email, otp, newPassword });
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
      <div className="card bg-base-100 border border-base-300 p-6 space-y-4">
        <h1 className="text-2xl font-bold text-center">Reset Password</h1>
        {step === 1 ? (
          <form onSubmit={handleRequestOtp} className="space-y-3">
            <input
              type="email"
              required
              placeholder="Your account email"
              className="input input-sm input-bordered w-full"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm w-full" disabled={loading}>
              {loading ? 'Sending...' : 'Send Reset OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-3">
            <input
              required
              pattern="\d{6}"
              maxLength={6}
              placeholder="6-digit OTP"
              className="input input-sm input-bordered w-full font-mono text-center tracking-widest"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New password (min 8 chars)"
              className="input input-sm input-bordered w-full"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm w-full" disabled={loading}>
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
