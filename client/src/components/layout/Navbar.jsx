import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Cpu,
  Menu,
  Search,
  ShoppingCart,
  Store,
  ShieldCheck,
  User,
  LogOut,
  Package,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium ${isActive ? 'text-primary' : 'text-base-content/80 hover:text-base-content'}`;

  return (
    <header className="bg-base-100 border-b border-base-300 sticky top-0 z-40">
      <div className="navbar max-w-7xl mx-auto px-4 gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <div className="dropdown lg:hidden">
            <div tabIndex={0} role="button" className="btn btn-ghost btn-square" aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </div>
            <ul tabIndex={0} className="menu dropdown-content bg-base-100 rounded-box z-50 mt-2 w-56 p-2 shadow-lg border border-base-300">
              <li><Link to="/catalog">Marketplace</Link></li>
              <li><Link to="/kit-builder">Kit Builder</Link></li>
              {user && <li><Link to="/orders">Orders & Rentals</Link></li>}
              {user && <li><Link to="/seller">Seller Dashboard</Link></li>}
              {user?.role === 'admin' && <li><Link to="/admin">Admin Dashboard</Link></li>}
              <li><Link to="/help/compatibility">Compatibility Help</Link></li>
              <li><Link to="/legal/rental-policy">Rental Policy</Link></li>
            </ul>
          </div>

          <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="bg-primary text-primary-content p-1.5 rounded-lg">
              <Cpu className="w-5 h-5" />
            </span>
            <span>CircuitSathi</span>
          </Link>
        </div>

        <nav className="hidden lg:flex items-center gap-5 ml-4">
          <NavLink to="/catalog" className={navLinkClass}>Marketplace</NavLink>
          <NavLink to="/kit-builder" className={navLinkClass}>Kit Builder</NavLink>
          {user && <NavLink to="/orders" className={navLinkClass}>Orders</NavLink>}
          {user && <NavLink to="/seller" className={navLinkClass}>Seller</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin" className={navLinkClass}>Admin</NavLink>}
        </nav>

        <form onSubmit={handleSearch} className="flex-1 max-w-md mx-auto hidden md:flex">
          <div className="join w-full">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Arduino, ESP32, sensors..."
              className="input input-sm join-item w-full border-base-300 focus:border-primary"
              aria-label="Search components"
            />
            <button type="submit" className="btn btn-sm join-item border-base-300" aria-label="Search">
              <Search className="w-4 h-4" />
            </button>
          </div>
        </form>

        <div className="flex items-center gap-2 ml-auto shrink-0">
          <Link to="/cart" className="btn btn-ghost btn-sm btn-square relative" aria-label="Shopping cart">
            <ShoppingCart className="w-5 h-5" />
            {itemCount > 0 && (
              <span className="badge badge-primary badge-xs absolute -top-0.5 -right-0.5">
                {itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="dropdown dropdown-end">
              <div tabIndex={0} role="button" className="btn btn-ghost btn-sm gap-2">
                <User className="w-4 h-4" />
                <span className="hidden sm:inline max-w-[120px] truncate">{user.name}</span>
              </div>
              <ul tabIndex={0} className="menu dropdown-content bg-base-100 rounded-box z-50 mt-2 w-56 p-2 shadow-lg border border-base-300">
                <li className="menu-title px-3 py-1 text-xs">
                  <span>{user.email}</span>
                </li>
                <li><Link to="/profile"><User className="w-4 h-4" /> Profile</Link></li>
                <li><Link to="/orders"><Package className="w-4 h-4" /> Orders & Rentals</Link></li>
                <li><Link to="/seller"><Store className="w-4 h-4" /> Seller Dashboard</Link></li>
                {user.role === 'admin' && (
                  <li><Link to="/admin"><ShieldCheck className="w-4 h-4" /> Admin Console</Link></li>
                )}
                <div className="divider my-1" />
                <li>
                  <button type="button" onClick={handleLogout} className="text-error">
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                </li>
              </ul>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link to="/login" className="btn btn-ghost btn-sm">Login</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Register</Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile search bar */}
      <form onSubmit={handleSearch} className="px-4 pb-2.5 md:hidden">
        <div className="join w-full">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Arduino, ESP32, sensors..."
            className="input input-sm join-item w-full border-base-300"
          />
          <button type="submit" className="btn btn-sm join-item border-base-300" aria-label="Search">
            <Search className="w-4 h-4" />
          </button>
        </div>
      </form>
    </header>
  );
}
