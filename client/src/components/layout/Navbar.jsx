import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  ShoppingBag,
  Sun,
  Moon,
  SlidersHorizontal,
  X,
  ArrowRight,
  LogOut,
  User,
  Package,
  Store,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { usePreferences } from '../../context/PreferencesContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const { isDark, toggleDarkMode, openPrefs } = usePreferences();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchOpen(false);
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `relative py-1 text-[13px] font-medium tracking-wide transition-colors ${
      isActive
        ? 'text-primary border-b border-primary'
        : 'text-base-content/70 hover:text-base-content border-b border-transparent'
    }`;

  return (
    <header className="bg-base-100/95 backdrop-blur border-b border-base-300 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="dropdown lg:hidden">
            <div tabIndex={0} role="button" className="btn btn-ghost btn-square btn-sm" aria-label="Open menu">
              <Menu className="size-4" />
            </div>
            <ul tabIndex={0} className="menu dropdown-content bg-base-100 z-50 mt-3 w-60 p-2 border border-base-300 shadow-lg">
              <li><Link to="/">Home</Link></li>
              <li><Link to="/catalog">Catalog</Link></li>
              <li><Link to="/kit-builder">Kit Builder</Link></li>
              {user && <li><Link to="/orders">Orders &amp; Rentals</Link></li>}
              {user && <li><Link to="/seller">Seller Studio</Link></li>}
              {user?.role === 'admin' && <li><Link to="/admin">Admin Console</Link></li>}
              <div className="divider my-1" />
              <li>
                <button type="button" onClick={openPrefs}>
                  <SlidersHorizontal className="size-3.5" /> Preferences &amp; Theme
                </button>
              </li>
              <li><Link to="/help/compatibility">Compatibility Guide</Link></li>
              <li><Link to="/legal/rental-policy">Rental Policy</Link></li>
            </ul>
          </div>

          <Link to="/" className="font-display text-lg font-bold tracking-tight text-base-content">
            CircuitSathi<span className="text-primary">.</span>
          </Link>
        </div>

        {/* Center: Clean Editorial Nav */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
          <NavLink to="/" end className={navLinkClass}>Home</NavLink>
          <NavLink to="/catalog" className={navLinkClass}>Catalog</NavLink>
          <NavLink to="/kit-builder" className={navLinkClass}>Kit Builder</NavLink>
          {user && <NavLink to="/orders" className={navLinkClass}>Orders</NavLink>}
          {user && <NavLink to="/seller" className={navLinkClass}>Seller</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin" className={navLinkClass}>Admin</NavLink>}
        </nav>

        {/* Right: Minimal Tools + Auth */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className="btn btn-ghost btn-sm btn-square"
            aria-label="Toggle search"
            title="Search catalog"
          >
            {searchOpen ? <X className="size-4" /> : <Search className="size-4" />}
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="btn btn-ghost btn-sm btn-square"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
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
            <ShoppingBag className="size-4" />
            {itemCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-primary text-primary-content text-[10px] font-mono font-medium flex items-center justify-center tabular-nums">
                {itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="dropdown dropdown-end ml-1">
              <div
                tabIndex={0}
                role="button"
                className="border border-base-300 hover:border-primary px-3 py-1.5 text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
                <User className="size-3.5 sm:hidden" />
                <ArrowRight className="size-3 text-base-content/50 hidden sm:inline" />
              </div>
              <ul tabIndex={0} className="menu dropdown-content bg-base-100 z-50 mt-2 w-56 p-2 border border-base-300 shadow-lg">
                <li className="menu-title px-3 py-1">
                  <span className="font-mono text-[11px] truncate">{user.email}</span>
                </li>
                <li><Link to="/profile"><User className="size-3.5" /> Profile &amp; Preferences</Link></li>
                <li><Link to="/orders"><Package className="size-3.5" /> Orders &amp; Rentals</Link></li>
                <li><Link to="/seller"><Store className="size-3.5" /> Seller Dashboard</Link></li>
                {user.role === 'admin' && (
                  <li><Link to="/admin"><ShieldCheck className="size-3.5" /> Admin Console</Link></li>
                )}
                <div className="divider my-1" />
                <li>
                  <button type="button" onClick={handleLogout} className="text-error">
                    <LogOut className="size-3.5" /> Logout
                  </button>
                </li>
              </ul>
            </div>
          ) : (
            <Link to="/login" className="btn-arch ml-1 !py-1.5 !px-3.5">
              <span>Sign In</span>
              <ArrowRight className="size-3" />
            </Link>
          )}
        </div>
      </div>

      {/* Expandable Search Drawer */}
      {searchOpen && (
        <div className="border-t border-base-300 bg-base-200/80">
          <form onSubmit={handleSearch} className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
            <Search className="size-4 text-base-content/50 shrink-0" />
            <input
              autoFocus
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Arduino Uno, ESP32, OLED, sensors..."
              className="flex-1 bg-transparent outline-none text-sm placeholder:text-base-content/45"
            />
            <button type="submit" className="btn-arch-solid !py-1.5 !px-4">
              Search
            </button>
          </form>
        </div>
      )}
    </header>
  );
}
