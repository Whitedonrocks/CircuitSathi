import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { usePageTitle } from '../hooks/usePageTitle';

export default function LoginPage() {
  usePageTitle('Login');
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name}!`, 'success');
      const target = location.state?.from || (user.role === 'admin' ? '/admin' : '/');
      navigate(target, { replace: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="card bg-base-100 border border-base-300 p-6 space-y-5">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Sign in to CircuitSathi</h1>
          <p className="text-xs text-base-content/70 mt-1">Buy, sell, rent &amp; build compatible kits</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Email</span>
            <input
              type="email"
              required
              className="input input-sm input-bordered w-full"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Password</span>
            <input
              type="password"
              required
              className="input input-sm input-bordered w-full"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary btn-sm w-full" disabled={loading}>
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="text-xs text-center space-y-1">
          <div>
            <Link to="/forgot-password" className="link link-primary">Forgot password?</Link>
          </div>
          <div className="text-base-content/70">
            New here? <Link to="/register" className="link link-primary">Create an account</Link>
          </div>
        </div>

        <div className="bg-base-200 rounded-lg p-3 text-[11px] text-base-content/75 space-y-0.5">
          <div className="font-semibold">Demo Credentials (after seed):</div>
          <div>Student: <code>aarav@student.edu.np</code> / <code>Student@123</code></div>
          <div>Admin: <code>admin@circuitsathi.edu.np</code> / <code>Admin@1234</code></div>
        </div>
      </div>
    </div>
  );
}
