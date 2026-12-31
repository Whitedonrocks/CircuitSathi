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
  Sun,
  Moon,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { usePreferences } from '../../context/PreferencesContext';

function initialsOf(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const { isDark, toggleDarkMode, openPrefs } = usePreferences();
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
    `px-2.5 py-1.5 rounded-field text-sm font-medium transition-colors ${
      isActive
        ? 'bg-primary/12 text-primary'
        : 'text-base-content/75 hover:text-base-content hover:bg-base-200'
    }`;

  return (
    <header className="bg-base-100/90 backdrop-blur border-b border-base-300 sticky top-0 z-40">
      <div className="navbar max-w-7xl mx-auto px-4 gap-2 sm:gap-3 min-h-16">
        <div className="flex items-center gap-2 shrink-0">
          <div className="dropdown lg:hidden">
            <div tabIndex={0} role="button" className="btn btn-ghost btn-square btn-sm" aria-label="Open menu">
              <Menu className="size-5" />
            </div>
            <ul tabIndex={0} className="menu dropdown-content bg-base-100 rounded-box z-50 mt-2 w-60 p-2 shadow-lg border border-base-300">
              <li><Link to="/catalog">Marketplace</Link></li>
              <li><Link to="/kit-builder">Kit Builder</Link></li>
              {user && <li><Link to="/orders">Orders &amp; Rentals</Link></li>}
              {user && <li><Link to="/seller">Seller Dashboard</Link></li>}
              {user?.role === 'admin' && <li><Link to="/admin">Admin Dashboard</Link></li>}
              <div className="divider my-1" />
              <li>
                <button type="button" onClick={openPrefs}>
                  <SlidersHorizontal className="size-4" /> Preferences &amp; Themes
                </button>
              </li>
              <li><Link to="/help/compatibility">Compatibility Help</Link></li>
              <li><Link to="/legal/rental-policy">Rental Policy</Link></li>
            </ul>
          </div>

          <Link to="/" className="flex items-center gap-2 text-lg font-bold">
            <span className="bg-primary text-primary-content size-8 rounded-lg flex items-center justify-center shadow-sm">
              <Cpu className="size-4" />
            </span>
            <span className="hidden xs:inline sm:inline">CircuitSathi</span>
          </Link>
        </div>

        <nav className="hidden lg:flex items-center gap-1 ml-2">
          <NavLink to="/catalog" className={navLinkClass}>Marketplace</NavLink>
          <NavLink to="/kit-builder" className={navLinkClass}>Kit Builder</NavLink>
          {user && <NavLink to="/orders" className={navLinkClass}>Orders</NavLink>}
          {user && <NavLink to="/seller" className={navLinkClass}>Seller</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin" className={navLinkClass}>Admin</NavLink>}
        </nav>

        <form onSubmit={handleSearch} className="flex-1 max-w-md mx-auto hidden md:flex">
          <label className="input input-sm input-bordered rounded-full flex items-center gap-2 w-full bg-base-200/70 focus-within:bg-base-100 focus-within:border-primary">
            <Search className="size-4 text-base-content/50 shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Arduino, ESP32, sensors..."
              className="grow bg-transparent outline-none text-sm"
              aria-label="Search components"
            />
          </label>
        </form>

        <div className="flex items-center gap-1 sm:gap-1.5 ml-auto shrink-0">
          <button
            type="button"
            onClick={toggleDarkMode}
            className="btn btn-ghost btn-sm btn-square"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>

          <button
            type="button"
            onClick={openPrefs}
            className="btn btn-ghost btn-sm btn-square"
            aria-label="Personal preferences"
            title="Themes & Preferences"
          >
            <SlidersHorizontal className="size-4" />
          </button>

          <Link to="/cart" className="btn btn-ghost btn-sm btn-square relative" aria-label="Shopping cart">
            <ShoppingCart className="size-4" />
            {itemCount > 0 && (
              <span className="badge badge-primary badge-xs absolute -top-0.5 -right-0.5 tabular-nums">
                {itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="dropdown dropdown-end ml-0.5">
              <div tabIndex={0} role="button" className="btn btn-ghost btn-sm gap-2 px-2">
                <span className="size-7 rounded-full bg-primary/15 text-primary font-semibold text-xs flex items-center justify-center">
                  {initialsOf(user.name)}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate text-sm">{user.name}</span>
              </div>
              <ul tabIndex={0} className="menu dropdown-content bg-base-100 rounded-box z-50 mt-2 w-60 p-2 shadow-lg border border-base-300">
                <li className="menu-title px-3 py-1">
                  <span className="text-xs font-medium truncate">{user.email}</span>
                </li>
                <li><Link to="/profile"><User className="size-4" /> Profile &amp; Preferences</Link></li>
                <li><Link to="/orders"><Package className="size-4" /> Orders &amp; Rentals</Link></li>
                <li><Link to="/seller"><Store className="size-4" /> Seller Dashboard</Link></li>
                {user.role === 'admin' && (
                  <li><Link to="/admin"><ShieldCheck className="size-4" /> Admin Console</Link></li>
                )}
                <li>
                  <button type="button" onClick={openPrefs}>
                    <SlidersHorizontal className="size-4" /> Customize Theme
                  </button>
                </li>
                <div className="divider my-1" />
                <li>
                  <button type="button" onClick={handleLogout} className="text-error">
                    <LogOut className="size-4" /> Logout
                  </button>
                </li>
              </ul>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 ml-1">
              <Link to="/login" className="btn btn-ghost btn-sm">Login</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Register</Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile search bar */}
      <form onSubmit={handleSearch} className="px-4 pb-2.5 md:hidden">
        <label className="input input-sm input-bordered rounded-full flex items-center gap-2 w-full bg-base-200/70">
          <Search className="size-4 text-base-content/50 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Arduino, ESP32, sensors..."
            className="grow bg-transparent outline-none text-sm"
            aria-label="Search components"
          />
        </label>
      </form>
    </header>
  );
}
