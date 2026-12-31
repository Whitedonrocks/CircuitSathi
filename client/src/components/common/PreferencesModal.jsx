import { X, RotateCcw, Monitor, Check, LayoutGrid, List } from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';

const THEME_OPTIONS = [
  {
    id: 'circuitsathi',
    label: 'Alabaster Studio',
    desc: 'Light architectural warm-stone',
    bg: '#F7F6F2',
    surface: '#EFECE6',
    primary: '#282522',
    accent: '#8C6A43',
  },
  {
    id: 'circuitsathi-dark',
    label: 'Obsidian Brass',
    desc: 'Dark matte editorial',
    bg: '#131417',
    surface: '#1B1C20',
    primary: '#D6B27E',
    accent: '#C89B5B',
  },
  {
    id: 'pcb-emerald',
    label: 'PCB Emerald',
    desc: 'Solder-mask & gold',
    bg: '#0E1F19',
    surface: '#162C24',
    primary: '#D8B256',
    accent: '#C78A52',
  },
  {
    id: 'warm-paper',
    label: 'Warm Paper',
    desc: 'Soft parchment tones',
    bg: '#F2ECE1',
    surface: '#E9E1D3',
    primary: '#4A3A2E',
    accent: '#9E623C',
  },
];

const BOARD_OPTIONS = [
  { slug: 'arduino-uno-r3', label: 'Arduino Uno R3 (5V)' },
  { slug: 'arduino-nano-v3', label: 'Arduino Nano V3 (5V)' },
  { slug: 'esp32-devkit-v1', label: 'ESP32 DevKit V1 (3.3V)' },
  { slug: 'nodemcu-esp8266', label: 'NodeMCU ESP8266 (3.3V)' },
  { slug: 'raspberry-pi-pico', label: 'Raspberry Pi Pico (3.3V)' },
];

export default function PreferencesModal() {
  const { prefs, prefsOpen, closePrefs, updatePref, resetPrefs } = usePreferences();

  if (!prefsOpen) return null;

  return (
    <div className="modal modal-open z-50">
      <div className="modal-box max-w-xl space-y-5">
        <div className="flex items-center justify-between border-b border-base-300 pb-3">
          <div>
            <h2 className="font-bold text-lg">Personal Preferences</h2>
            <p className="text-xs text-base-content/70">Saved automatically in this browser.</p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost btn-circle"
            onClick={closePrefs}
            aria-label="Close preferences"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Theme Picker */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Appearance &amp; Theme</h3>
            <button
              type="button"
              onClick={() => updatePref('theme', 'system')}
              className={`btn btn-xs gap-1.5 ${
                prefs.theme === 'system' ? 'btn-primary' : 'btn-outline border-base-300'
              }`}
            >
              <Monitor className="size-3.5" /> Match System
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {THEME_OPTIONS.map((t) => {
              const selected = prefs.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updatePref('theme', t.id)}
                  className={`text-left rounded-box border p-3 transition-colors ${
                    selected
                      ? 'border-primary bg-primary/10'
                      : 'border-base-300 hover:border-base-content/40 bg-base-100'
                  }`}
                >
                  <div
                    className="h-10 rounded-lg mb-2 p-2 flex items-center justify-between border border-black/10"
                    style={{ backgroundColor: t.bg }}
                  >
                    <div className="flex gap-1.5 items-center">
                      <span
                        className="size-4 rounded-full"
                        style={{ backgroundColor: t.surface, border: '1px solid rgba(128,128,128,0.25)' }}
                      />
                      <span className="size-4 rounded-full" style={{ backgroundColor: t.primary }} />
                      <span className="size-4 rounded-full" style={{ backgroundColor: t.accent }} />
                    </div>
                    {selected && <Check className="size-4 text-primary" />}
                  </div>
                  <div className="text-xs font-semibold">{t.label}</div>
                  <div className="text-[11px] text-base-content/65">{t.desc}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Layout Density & Font Size */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className="text-sm font-semibold block">Layout Density</span>
            <div className="join w-full">
              {['comfortable', 'compact'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => updatePref('density', d)}
                  className={`btn btn-sm join-item flex-1 capitalize ${
                    prefs.density === d ? 'btn-primary' : 'btn-outline border-base-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-semibold block">Text Size</span>
            <div className="join w-full">
              {[
                { id: 'normal', label: 'Normal' },
                { id: 'large', label: 'Large' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => updatePref('fontScale', f.id)}
                  className={`btn btn-sm join-item flex-1 ${
                    prefs.fontScale === f.id ? 'btn-primary' : 'btn-outline border-base-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Catalog Default View & Kit Builder Default Board */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className="text-sm font-semibold block">Default Catalog View</span>
            <div className="join w-full">
              <button
                type="button"
                onClick={() => updatePref('catalogView', 'grid')}
                className={`btn btn-sm join-item flex-1 gap-1.5 ${
                  prefs.catalogView === 'grid' ? 'btn-primary' : 'btn-outline border-base-300'
                }`}
              >
                <LayoutGrid className="size-3.5" /> Grid
              </button>
              <button
                type="button"
                onClick={() => updatePref('catalogView', 'list')}
                className={`btn btn-sm join-item flex-1 gap-1.5 ${
                  prefs.catalogView === 'list' ? 'btn-primary' : 'btn-outline border-base-300'
                }`}
              >
                <List className="size-3.5" /> List
              </button>
            </div>
          </div>

          <label className="space-y-1.5 block">
            <span className="text-sm font-semibold block">Default Kit Board</span>
            <select
              className="select select-sm select-bordered w-full"
              value={prefs.defaultBoardSlug}
              onChange={(e) => updatePref('defaultBoardSlug', e.target.value)}
            >
              {BOARD_OPTIONS.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>
        </section>

        {/* Accessibility */}
        <label className="flex items-center justify-between gap-3 rounded-box bg-base-200 px-3.5 py-2.5 cursor-pointer">
          <div>
            <div className="text-sm font-medium">Reduce Motion</div>
            <div className="text-xs text-base-content/65">Minimize transitions across the interface.</div>
          </div>
          <input
            type="checkbox"
            className="toggle toggle-primary toggle-sm"
            checked={Boolean(prefs.reducedMotion)}
            onChange={(e) => updatePref('reducedMotion', e.target.checked)}
          />
        </label>

        <div className="modal-action pt-1 border-t border-base-300">
          <button type="button" className="btn btn-ghost btn-sm gap-1.5 mr-auto" onClick={resetPrefs}>
            <RotateCcw className="size-3.5" /> Reset Defaults
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={closePrefs}>
            Done
          </button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={closePrefs} />
    </div>
  );
}
