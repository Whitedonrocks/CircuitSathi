import { useState } from 'react';
import { SlidersHorizontal, Sun, Moon } from 'lucide-react';
import { authApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePreferences } from '../context/PreferencesContext';
import { usePageTitle } from '../hooks/usePageTitle';

const THEMES = [
  { id: 'circuitsathi', label: 'Alabaster Studio' },
  { id: 'circuitsathi-dark', label: 'Obsidian Brass' },
  { id: 'pcb-emerald', label: 'PCB Emerald' },
  { id: 'warm-paper', label: 'Warm Paper' },
];

export default function ProfilePage() {
  usePageTitle('My Profile & Preferences');
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { prefs, isDark, toggleDarkMode, updatePref, openPrefs } = usePreferences();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authApi.updateMe({ name, phone });
      await refreshUser();
      showToast('Profile updated!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-10 space-y-8">
      <div className="space-y-1">
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">/ Account</div>
        <h1 className="font-display text-3xl font-medium">My Profile &amp; Preferences</h1>
      </div>

      {/* Account Info */}
      <div className="space-y-5 pb-8 border-b border-base-300">
        <dl className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-base-content/60">Email</dt>
            <dd className="font-medium truncate">{user?.email}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-base-content/60">Role</dt>
            <dd>
              <span className="inline-flex items-center rounded-full bg-base-200 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-base-content/80">
                {user?.role}
              </span>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-base-content/60">Seller Stats</dt>
            <dd className="tabular-nums text-base-content/85">
              {user?.sellerStats?.avgRating?.toFixed(1) || 'New'} ({user?.sellerStats?.reviewCount || 0} reviews) ·{' '}
              {user?.sellerStats?.completedOrders || 0} completed
            </dd>
          </div>
        </dl>

        <form onSubmit={handleSave} className="space-y-3 pt-2">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-base-content/75">Full Name</span>
            <input
              required
              className="input input-sm input-bordered w-full bg-base-200/40"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-base-content/75">Phone Number</span>
            <input
              required
              className="input input-sm input-bordered w-full bg-base-200/40"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-arch-solid" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      {/* Personal Preferences */}
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-medium">Personal Preferences</h2>
            <p className="text-xs text-base-content/65">Theme, layout density, text size &amp; defaults.</p>
          </div>
          <button
            type="button"
            onClick={openPrefs}
            className="btn btn-ghost btn-sm gap-1.5 text-base-content/80 hover:text-primary"
          >
            <SlidersHorizontal className="size-4" />
            <span>Customize All</span>
          </button>
        </div>

        {/* Clean Dark Mode Toggle Row */}
        <label className="flex items-center justify-between gap-4 py-3 border-y border-base-300 cursor-pointer">
          <div className="flex items-center gap-2.5 text-sm">
            {isDark ? <Moon className="size-4 text-primary" /> : <Sun className="size-4 text-primary" />}
            <div>
              <div className="font-medium">Dark Mode</div>
              <div className="text-xs text-base-content/60">
                {isDark ? 'Using dark appearance' : 'Using light appearance'}
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            className="toggle toggle-primary toggle-sm"
            checked={isDark}
            onChange={toggleDarkMode}
            aria-label="Toggle dark mode"
          />
        </label>

        {/* Borderless Theme Pills */}
        <div className="space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-base-content/55 block">
            Theme Preset
          </span>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => {
              const active = prefs.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updatePref('theme', t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-primary text-primary-content'
                      : 'bg-base-200 text-base-content/75 hover:bg-base-300 hover:text-base-content'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
