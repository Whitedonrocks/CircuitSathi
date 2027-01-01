import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { User, UserPlus, ShieldCheck, ShoppingCart, X } from 'lucide-react';
import { cartApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { clearPendingCartItem, getPendingCartItem } from '../utils/pendingCart';
import { usePageTitle } from '../hooks/usePageTitle';

export default function LoginPage() {
  usePageTitle('Login');
  const { login } = useAuth();
  const { refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingItem, setPendingItem] = useState(() => getPendingCartItem());

  const handleDismissPending = () => {
    clearPendingCartItem();
    setPendingItem(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      const pending = getPendingCartItem();
      if (pending) {
        try {
          await cartApi.addItem({
            listingId: pending.listingId,
            mode: pending.mode,
            quantity: pending.quantity,
            rentalStartDate: pending.rentalStartDate,
            rentalEndDate: pending.rentalEndDate,
          });
          await refreshCart(true);
          clearPendingCartItem();
          setPendingItem(null);
          showToast(
            `Welcome back, ${user.name}! Added "${pending.title}" (×${pending.quantity}) to your cart.`,
            'success'
          );
          navigate(location.state?.from || pending.returnTo || '/cart', {
            replace: true,
            state: { autoAdded: pending },
          });
          return;
        } catch (cartErr) {
          showToast(
            `Signed in as ${user.name}, but couldn't add item: ${getErrorMessage(cartErr)}`,
            'warning'
          );
          if (cartErr?.response?.status === 403) {
            clearPendingCartItem();
            setPendingItem(null);
          }
          navigate(location.state?.from || pending.returnTo || '/', { replace: true });
          return;
        }
      }
      showToast(`Welcome back, ${user.name}!`, 'success');
      const target = location.state?.from || (user.role === 'admin' ? '/admin' : '/');
      navigate(target, { replace: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-3xl bg-base-100 shadow-lg p-7 sm:p-8 space-y-5">
        <div className="text-center">
          <h1 className="font-display text-2xl font-bold">Sign in to CircuitSathi</h1>
          <p className="text-xs text-base-content/70 mt-1">Buy, sell, rent &amp; build compatible kits</p>
        </div>

        {pendingItem && (
          <div className="rounded-2xl bg-primary/10 px-4 py-3 text-xs flex items-start gap-2.5">
            <ShoppingCart className="size-4 text-primary shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0 space-y-0.5">
              <div className="font-semibold text-base-content">Saved for your cart:</div>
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
              <div className="text-base-content/65">Will be added automatically once you sign in.</div>
            </div>
            <button
              type="button"
              onClick={handleDismissPending}
              aria-label="Dismiss saved cart item"
              className="btn btn-ghost btn-xs btn-circle shrink-0"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Email</span>
            <input
              type="email"
              required
              className="input input-sm input-bordered w-full rounded-xl bg-base-200/40"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Password</span>
            <input
              type="password"
              required
              className="input input-sm input-bordered w-full rounded-xl bg-base-200/40"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-arch-solid w-full justify-center !py-2.5" disabled={loading}>
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="text-xs text-center space-y-1">
          <div>
            <Link to="/forgot-password" className="link link-primary">Forgot password?</Link>
          </div>
          <div className="text-base-content/70">
            New here?{' '}
            <Link to="/register" state={location.state} className="link link-primary">
              Create an account
            </Link>
          </div>
        </div>

        <div className="bg-base-200/60 rounded-2xl p-4 space-y-2.5">
          <div className="text-[11px] font-semibold text-base-content/75">Quick Demo Fill (after seed):</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('aarav@student.edu.np', 'Student@123')}
              className="rounded-full bg-base-100 shadow-sm hover:bg-primary hover:text-primary-content px-3 py-1.5 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <User className="size-3" /> Student Demo
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin@circuitsathi.edu.np', 'Admin@1234')}
              className="rounded-full bg-base-100 shadow-sm hover:bg-primary hover:text-primary-content px-3 py-1.5 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <ShieldCheck className="size-3" /> Admin Demo
            </button>
            <button
              type="button"
              onClick={() => fillDemo('kiran@student.edu.np', 'Student@123')}
              className="col-span-2 rounded-full bg-base-100 shadow-sm hover:bg-primary hover:text-primary-content px-3 py-1.5 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <UserPlus className="size-3" /> 0-Listing User
            </button>
          </div>
          <div className="text-[11px] text-base-content/60">
            Student: <code>aarav@student.edu.np</code> · New (0 listings): <code>kiran@student.edu.np</code> · Admin: <code>admin@circuitsathi.edu.np</code>
          </div>
        </div>
      </div>
    </div>
  );
}
