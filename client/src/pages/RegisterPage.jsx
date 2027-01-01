import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { authApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { getPendingCartItem } from '../utils/pendingCart';
import { usePageTitle } from '../hooks/usePageTitle';

export default function RegisterPage() {
  usePageTitle('Create Account');
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [loading, setLoading] = useState(false);
  const pendingItem = getPendingCartItem();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.register(form);
      showToast('Account created! Enter the 6-digit OTP sent to your email.', 'success');
      navigate(`/verify-otp?email=${encodeURIComponent(form.email)}`, { state: location.state });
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
          <h1 className="font-display text-2xl font-bold">Create Student Account</h1>
          <p className="text-xs text-base-content/70 mt-1">One verified account can buy, rent &amp; sell components</p>
        </div>

        {pendingItem && (
          <div className="rounded-2xl bg-primary/10 px-4 py-3 text-xs flex items-start gap-2.5">
            <ShoppingCart className="size-4 text-primary shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0 space-y-0.5">
              <div className="font-semibold text-base-content">Your cart selection is saved</div>
              <div className="text-base-content/85 truncate">
                {pendingItem.title}{' '}
                <span className="font-mono">
                  (×{pendingItem.quantity} ·{' '}
                  {pendingItem.mode === 'rent'
                    ? `Rent ${pendingItem.rentalStartDate} → ${pendingItem.rentalEndDate}`
                    : 'Buy Permanently'}
                  )
                </span>
              </div>
              <div className="text-base-content/65">
                It will be added automatically after you verify and sign in.
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Full Name</span>
            <input
              required
              minLength={2}
              className="input input-sm input-bordered w-full rounded-xl bg-base-200/40"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Email</span>
            <input
              type="email"
              required
              className="input input-sm input-bordered w-full rounded-xl bg-base-200/40"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Phone Number</span>
            <input
              required
              minLength={7}
              className="input input-sm input-bordered w-full rounded-xl bg-base-200/40"
              placeholder="98XXXXXXXX"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Password (min 8 chars)</span>
            <input
              type="password"
              required
              minLength={8}
              className="input input-sm input-bordered w-full rounded-xl bg-base-200/40"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          <button type="submit" className="btn-arch-solid w-full justify-center !py-2.5" disabled={loading}>
            {loading ? 'Registering...' : 'Register & Send OTP'}
          </button>
        </form>

        <p className="text-xs text-center text-base-content/70">
          Already registered?{' '}
          <Link to="/login" state={location.state} className="link link-primary">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
