import { useEffect, useRef, useState } from 'react';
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
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (searchOpen) {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [searchOpen]);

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
    <header className="bg-base-100/90 backdrop-blur-md border-b border-base-300/40 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="dropdown lg:hidden">
            <div tabIndex={0} role="button" className="btn btn-ghost btn-circle btn-sm" aria-label="Open menu">
              <Menu className="size-4" />
            </div>
            <ul tabIndex={0} className="menu dropdown-content bg-base-100 z-50 mt-3 w-60 p-2 rounded-2xl border border-base-300/60 shadow-xl">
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
          <form
            onSubmit={handleSearch}
            className={`relative flex items-center rounded-full border h-9 overflow-hidden transition-[width,background-color,border-color,padding] duration-300 ease-out focus-within:border-primary ${
              searchOpen
                ? 'w-44 sm:w-64 px-3 gap-2 border-base-300 bg-base-200/90'
                : 'w-9 px-0 border-transparent bg-transparent hover:bg-base-200/70'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                if (searchOpen && searchTerm.trim()) {
                  handleSearch({ preventDefault: () => {} });
                } else {
                  setSearchOpen(true);
                }
              }}
              className={`flex items-center justify-center shrink-0 text-base-content/75 hover:text-base-content transition-colors ${
                searchOpen ? 'size-4' : 'w-9 h-9'
              }`}
              aria-label={searchOpen ? 'Submit search' : 'Open search'}
              title="Search catalog"
            >
              <Search className="size-4" />
            </button>
            <input
              ref={searchInputRef}
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearchOpen(false);
                  setSearchTerm('');
                }
              }}
              tabIndex={searchOpen ? 0 : -1}
              placeholder="Search parts..."
              className={`min-w-0 bg-transparent outline-none text-xs placeholder:text-base-content/50 transition-opacity duration-200 ${
                searchOpen ? 'w-full opacity-100 delay-75' : 'w-0 opacity-0 pointer-events-none'
              }`}
              aria-label="Search components"
            />
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchTerm('');
              }}
              tabIndex={searchOpen ? 0 : -1}
              className={`text-base-content/55 hover:text-base-content shrink-0 transition-opacity duration-200 ${
                searchOpen ? 'opacity-100' : 'opacity-0 pointer-events-none w-0 overflow-hidden'
              }`}
              aria-label="Close search"
            >
              <X className="size-3.5" />
            </button>
          </form>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="btn btn-ghost btn-sm btn-square rounded-full group"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            {isDark ? (
              <Sun className="size-4 transition-transform duration-300 group-hover:rotate-45" />
            ) : (
              <Moon className="size-4 transition-transform duration-300 group-hover:-rotate-12" />
            )}
          </button>

          <button
            type="button"
            onClick={openPrefs}
            className="btn btn-ghost btn-sm btn-square rounded-full group"
            aria-label="Personal preferences"
            title="Themes & Preferences"
          >
            <SlidersHorizontal className="size-4 transition-transform duration-300 group-hover:scale-110" />
          </button>

          <Link to="/cart" className="btn btn-ghost btn-sm btn-square rounded-full relative" aria-label="Shopping cart">
            <ShoppingBag className="size-4" />
            {itemCount > 0 && (
              <span
                key={itemCount}
                className="animate-pop absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-primary text-primary-content text-[10px] font-mono font-medium flex items-center justify-center tabular-nums"
              >
                {itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="dropdown dropdown-end ml-1">
              <div
                tabIndex={0}
                role="button"
                className="rounded-full bg-base-200/80 hover:bg-base-200 pl-1.5 pr-3.5 py-1 text-xs font-medium flex items-center gap-2 transition-all duration-200 cursor-pointer shadow-sm"
              >
                <span className="size-6 rounded-full bg-primary text-primary-content text-[10px] font-semibold flex items-center justify-center shrink-0">
                  {(user.name || user.email || 'U').slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
              </div>
              <ul tabIndex={0} className="menu dropdown-content bg-base-100 z-50 mt-2.5 w-56 p-2 rounded-2xl border border-base-300/60 shadow-xl">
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
    </header>
  );
}
