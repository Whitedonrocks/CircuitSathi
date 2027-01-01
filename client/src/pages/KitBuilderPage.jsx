import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Minus,
  Trash2,
  Save,
  ShoppingCart,
  FolderOpen,
  Check,
  RotateCcw,
  ArrowRight,
  Search,
} from 'lucide-react';
import { componentsApi, kitsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { usePreferences } from '../context/PreferencesContext';
import CompatibilityReport from '../components/kitBuilder/CompatibilityReport';
import KitToCartModal from '../components/kitBuilder/KitToCartModal';
import LoadingSpinner from '../components/common/LoadingSpinner';
import AnimatedTabs from '../components/common/AnimatedTabs';
import { getComponentImage } from '../utils/format';
import { clearPendingKitDraft, getPendingKitDraft, setPendingKitDraft } from '../utils/pendingCart';
import { usePageTitle } from '../hooks/usePageTitle';

const PART_CATEGORIES = ['All', 'Sensor', 'Display', 'Actuator', 'Communication', 'Accessory'];

const DEMO_PRESETS = [
  {
    id: 'weather-uno',
    label: 'Weather Station (Uno)',
    boardSlug: 'arduino-uno-r3',
    parts: [
      { slug: 'dht22-am2302', quantity: 1 },
      { slug: 'ssd1306-oled-i2c', quantity: 1 },
      { slug: 'mb102-breadboard-830', quantity: 1 },
    ],
  },
  {
    id: 'voltage-esp32',
    label: '5V/3.3V Voltage Catch',
    boardSlug: 'esp32-devkit-v1',
    parts: [
      { slug: 'hc-sr04-ultrasonic', quantity: 1 },
      { slug: 'bmp280-pressure', quantity: 1 },
    ],
  },
  {
    id: 'i2c-collision',
    label: 'I2C Address Collision',
    boardSlug: 'esp32-devkit-v1',
    parts: [{ slug: 'bmp280-pressure', quantity: 2 }],
  },
  {
    id: 'current-overload',
    label: '5V Current Overload',
    boardSlug: 'arduino-uno-r3',
    parts: [{ slug: 'sg90-micro-servo', quantity: 2 }],
  },
];

export default function KitBuilderPage() {
  usePageTitle(
    'Project Kit Studio & Compatibility Checker',
    'Pick a microcontroller board, assemble sensors and modules, and automatically verify voltage, pins, I2C addresses, and current draw.'
  );
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const { showToast } = useToast();
  const { prefs } = usePreferences();
  const navigate = useNavigate();

  const [boards, setBoards] = useState([]);
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [kitId, setKitId] = useState(null);
  const [kitTitle, setKitTitle] = useState('');
  const [boardId, setBoardId] = useState('');
  const [selectedParts, setSelectedParts] = useState([]);
  const [partSearch, setPartSearch] = useState('');
  const [partCategory, setPartCategory] = useState('All');
  const [report, setReport] = useState(null);
  const [checking, setChecking] = useState(false);

  const [savedKits, setSavedKits] = useState([]);
  const [saving, setSaving] = useState(false);
  const [resolvedModal, setResolvedModal] = useState(null);
  const [addingKit, setAddingKit] = useState(false);

  useEffect(() => {
    Promise.all([componentsApi.list({ role: 'board' }), componentsApi.list({ role: 'part' })])
      .then(([bRes, pRes]) => {
        const bList = bRes.data.data || [];
        const pList = pRes.data.data || [];
        setBoards(bList);
        setParts(pList);

        const draft = getPendingKitDraft();
        if (draft) {
          const validBoard = bList.find((b) => b._id === draft.boardId);
          const partIds = new Set(pList.map((p) => p._id));
          const validParts = (draft.selectedParts || []).filter(
            (item) => item && partIds.has(item.componentId) && Number(item.quantity) > 0
          );
          if (draft.kitTitle) setKitTitle(draft.kitTitle);
          if (validBoard) setBoardId(validBoard._id);
          else {
            const preferred = bList.find((b) => b.slug === prefs.defaultBoardSlug);
            if (preferred) setBoardId(preferred._id);
            else if (bList[0]) setBoardId(bList[0]._id);
          }
          if (validParts.length > 0) setSelectedParts(validParts);
          clearPendingKitDraft();
          showToast('Restored your saved kit draft.', 'info');
        } else {
          const preferred = bList.find((b) => b.slug === prefs.defaultBoardSlug);
          if (preferred) setBoardId(preferred._id);
          else if (bList[0]) setBoardId(bList[0]._id);
        }
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadSavedKits = async () => {
    if (!user) return;
    try {
      const res = await kitsApi.list();
      setSavedKits(res.data.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadSavedKits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!boardId) return;
    let active = true;
    setChecking(true);
    kitsApi
      .checkCompatibility({ boardComponentId: boardId, items: selectedParts })
      .then((res) => {
        if (active) setReport(res.data.data?.report || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [boardId, selectedParts]);

  const addPart = (comp) => {
    if (!comp) return;
    setSelectedParts((prev) => {
      const existing = prev.find((i) => i.componentId === comp._id);
      if (existing) {
        return prev.map((i) =>
          i.componentId === comp._id ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
        );
      }
      return [...prev, { componentId: comp._id, quantity: 1 }];
    });
  };

  const updateQty = (compId, qty) => {
    if (qty <= 0) {
      setSelectedParts((prev) => prev.filter((i) => i.componentId !== compId));
      return;
    }
    setSelectedParts((prev) =>
      prev.map((i) => (i.componentId === compId ? { ...i, quantity: Math.min(20, qty) } : i))
    );
  };

  const applyPreset = (preset) => {
    const board = boards.find((b) => b.slug === preset.boardSlug);
    if (!board) return;
    const mapped = preset.parts
      .map((entry) => {
        const comp = parts.find((p) => p.slug === entry.slug);
        return comp ? { componentId: comp._id, quantity: entry.quantity } : null;
      })
      .filter(Boolean);
    setKitId(null);
    setKitTitle(preset.label);
    setBoardId(board._id);
    setSelectedParts(mapped);
    showToast(`Loaded preset: ${preset.label}`, 'info');
  };

  const saveKit = async () => {
    if (!user) {
      setPendingKitDraft({ kitTitle, boardId, selectedParts });
      showToast('Sign in to save or add your kit — your selected parts are preserved.', 'info');
      navigate('/login', { state: { from: '/kit-builder' } });
      return null;
    }
    const title = kitTitle.trim() || `My Kit (${boards.find((b) => b._id === boardId)?.name || 'Board'})`;
    setSaving(true);
    try {
      const payload = { title, boardComponentId: boardId, items: selectedParts };
      const res = kitId ? await kitsApi.update(kitId, payload) : await kitsApi.create(payload);
      const saved = res.data.data.kit;
      setKitId(saved._id);
      setKitTitle(saved.title);
      await loadSavedKits();
      showToast(kitId ? 'Kit updated.' : 'Kit saved!', 'success');
      return saved._id;
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleResolveToCart = async () => {
    if (!user) {
      setPendingKitDraft({ kitTitle, boardId, selectedParts });
      showToast('Sign in to save or add your kit — your selected parts are preserved.', 'info');
      navigate('/login', { state: { from: '/kit-builder' } });
      return;
    }
    let idToResolve = kitId;
    if (!idToResolve) {
      idToResolve = await saveKit();
      if (!idToResolve) return;
    }
    try {
      const res = await kitsApi.resolveListings(idToResolve);
      setResolvedModal(res.data.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleConfirmKitToCart = async (selections) => {
    if (!kitId) return;
    setAddingKit(true);
    try {
      const res = await kitsApi.addToCart(kitId, selections);
      await refreshCart();
      const { added = [], skipped = [] } = res.data.data || {};
      showToast(
        `Added ${added.length} item(s) to cart${skipped.length ? ` (${skipped.length} skipped)` : ''}.`,
        skipped.length ? 'warning' : 'success'
      );
      setResolvedModal(null);
      navigate('/cart');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setAddingKit(false);
    }
  };

  const loadKit = (kit) => {
    setKitId(kit._id);
    setKitTitle(kit.title);
    setBoardId(kit.boardComponentId?._id || kit.boardComponentId);
    setSelectedParts(
      (kit.items || []).map((i) => ({
        componentId: i.componentId?._id || i.componentId,
        quantity: i.quantity,
      }))
    );
  };

  const deleteSavedKit = async (id) => {
    try {
      await kitsApi.remove(id);
      if (kitId === id) {
        setKitId(null);
        setKitTitle('');
      }
      await loadSavedKits();
      showToast('Kit deleted.', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCopyBom = async () => {
    const board = boards.find((b) => b._id === boardId);
    const lines = [
      `CircuitSathi Kit: ${kitTitle.trim() || 'Untitled Project'}`,
      `Main Board: ${board?.name || '—'}`,
      `Compatibility Status: ${report?.overallStatus?.toUpperCase() || '—'}`,
      '',
      'Bill of Materials:',
      ...(selectedParts.length > 0
        ? selectedParts.map((item) => {
            const p = parts.find((c) => c._id === item.componentId);
            return `- ${p?.name || 'Component'} ×${item.quantity}`;
          })
        : ['- (No parts added yet)']),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('BOM copied to clipboard.', 'success');
    } catch {
      showToast('Could not access clipboard.', 'warning');
    }
  };

  if (loading) return <LoadingSpinner label="Loading datasheet-verified components..." />;

  const partMap = new Map(parts.map((p) => [p._id, p]));
  const qtyByPartId = new Map(selectedParts.map((i) => [i.componentId, i.quantity]));
  const selectedBoard = boards.find((b) => b._id === boardId);
  const totalPartCount = selectedParts.reduce((sum, i) => sum + i.quantity, 0);
  const levelShifter = parts.find((p) => p.slug === 'logic-level-shifter-4ch');
  const hasLevelShifter = Boolean(levelShifter && qtyByPartId.has(levelShifter._id));

  const filteredParts = parts.filter((p) => {
    const matchCat = partCategory === 'All' || p.category === partCategory;
    const matchQuery =
      p.name.toLowerCase().includes(partSearch.toLowerCase()) ||
      p.category.toLowerCase().includes(partSearch.toLowerCase());
    return matchCat && matchQuery;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Studio Header */}
      <div className="border-b border-base-300/40 pb-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex rounded-full bg-primary/10 px-3 py-0.5 font-mono text-[11px] uppercase tracking-[0.18em] text-primary">
              / Kit Studio
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight">
              Project Kit Builder
            </h1>
            <p className="text-sm text-base-content/65 max-w-xl text-pretty">
              Assemble your microcontroller and parts, verify voltage, pins, I2C addresses, and current limits live, then add the kit to your cart with buy or rent options per item.
            </p>
          </div>
          <div className="font-mono text-[11px] text-base-content/55 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-base-200/80 px-2.5 py-1 text-base-content">01 Board</span>
            <span>→</span>
            <span className={`rounded-full px-2.5 py-1 ${selectedParts.length > 0 ? 'bg-base-200/80 text-base-content' : ''}`}>02 Parts</span>
            <span>→</span>
            <span className={`rounded-full px-2.5 py-1 ${report ? 'bg-base-200/80 text-base-content' : ''}`}>03 Verify</span>
            <span>→</span>
            <span className="rounded-full px-2.5 py-1">04 Cart</span>
          </div>
        </div>

        {/* One-Click Demo Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-base-content/55 mr-1">
            Try Preset:
          </span>
          {DEMO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-full bg-base-200/80 hover:bg-primary hover:text-primary-content px-3.5 py-1.5 text-xs font-medium transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Saved Kits Strip */}
      {user && savedKits.length > 0 && (
        <div className="surface-soft px-5 py-3.5 flex flex-wrap items-center gap-3">
          <div className="font-mono text-[11px] uppercase tracking-wider text-base-content/65 flex items-center gap-1.5">
            <FolderOpen className="size-3.5" /> Saved Kits
          </div>
          <div className="flex flex-wrap gap-2">
            {savedKits.map((k) => (
              <div key={k._id} className="inline-flex items-center rounded-full bg-base-100 shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => loadKit(k)}
                  className={`px-3.5 py-1 text-xs transition-colors cursor-pointer ${
                    kitId === k._id ? 'bg-primary text-primary-content font-medium' : 'hover:bg-base-200/70'
                  }`}
                >
                  {k.title}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSavedKit(k._id)}
                  className="px-2 py-1 text-base-content/45 hover:text-error cursor-pointer transition-colors"
                  aria-label={`Delete ${k.title}`}
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 1: Board Deck */}
      <section className="space-y-3">
        <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/60">
          Step 01 · Choose Main Microcontroller Board
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {boards.map((b) => {
            const active = boardId === b._id;
            const img = getComponentImage(b);
            return (
              <button
                key={b._id}
                type="button"
                onClick={() => setBoardId(b._id)}
                className={`group relative text-left rounded-2xl bg-base-100 transition-all duration-300 flex flex-col overflow-hidden cursor-pointer ${
                  active
                    ? 'ring-2 ring-primary shadow-md -translate-y-0.5'
                    : 'shadow-sm hover:shadow-lg hover:-translate-y-1'
                }`}
              >
                {active && (
                  <span className="absolute top-2.5 right-2.5 z-10 size-6 rounded-full bg-primary text-primary-content flex items-center justify-center shadow-sm animate-pop">
                    <Check className="size-3.5" />
                  </span>
                )}
                {img && (
                  <div className="h-24 w-full bg-base-200 overflow-hidden">
                    <img
                      src={img}
                      alt={b.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  </div>
                )}
                <div className="p-3.5 space-y-2">
                  <span className="font-display font-medium text-xs leading-snug block">{b.name}</span>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[10px] tabular-nums">
                    <span className="rounded-full px-2 py-0.5 bg-base-200/80 text-base-content/80">
                      {b.specs?.logicVoltage}V
                    </span>
                    <span className="rounded-full px-2 py-0.5 bg-base-200/80 text-base-content/65">
                      {b.boardSpecs?.digitalPins}D / {b.boardSpecs?.analogPins}A
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-base-content/55 tabular-nums">
                    5V {b.boardSpecs?.maxCurrent5vMa}mA · 3.3V {b.boardSpecs?.maxCurrent3v3Ma}mA
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2 + Step 3 Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: BOM + Library */}
        <div className="lg:col-span-5 space-y-6">
          {/* Bill of Materials */}
          <div className="surface-soft p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2">
              <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-base-content/60">
                Bill of Materials ({totalPartCount})
              </div>
              {selectedParts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedParts([]);
                    setKitId(null);
                    setKitTitle('');
                  }}
                  className="rounded-full px-2.5 py-1 text-xs text-base-content/60 hover:text-error hover:bg-error/10 inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <RotateCcw className="size-3" /> Clear
                </button>
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-base-content/75">Project Name</span>
              <input
                type="text"
                className="input input-sm input-bordered w-full bg-base-100 rounded-xl border-base-300/60"
                placeholder="e.g. Smart Greenhouse Monitor"
                value={kitTitle}
                onChange={(e) => setKitTitle(e.target.value)}
              />
            </label>

            {selectedBoard && (
              <div className="text-xs flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-base-100 shadow-sm">
                <span className="font-medium truncate">{selectedBoard.name}</span>
                <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 font-mono text-[10px] uppercase shrink-0">
                  Main Board
                </span>
              </div>
            )}

            {selectedParts.length === 0 ? (
              <p className="text-xs text-base-content/55 py-2">
                Add components from the library below — or click a preset above to see live checks immediately.
              </p>
            ) : (
              <ul className="space-y-2">
                {selectedParts.map((item) => {
                  const comp = partMap.get(item.componentId);
                  const img = getComponentImage(comp);
                  return (
                    <li
                      key={item.componentId}
                      className="rounded-xl px-2.5 py-2 hover:bg-base-100/85 transition-colors flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {img && (
                          <img src={img} alt="" className="size-9 rounded-full object-cover shadow-sm shrink-0 bg-base-100" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium truncate">{comp?.name || 'Component'}</div>
                          <div className="font-mono text-[10px] text-base-content/55">
                            {comp?.specs?.logicVoltage != null ? `${comp.specs.logicVoltage}V · ` : ''}
                            {comp?.category}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="inline-flex items-center rounded-full bg-base-100 shadow-sm px-1 py-0.5">
                          <button
                            type="button"
                            onClick={() => updateQty(item.componentId, item.quantity - 1)}
                            className="size-6 rounded-full flex items-center justify-center hover:bg-base-200 transition-colors cursor-pointer"
                            aria-label={`Decrease quantity for ${comp?.name || 'part'}`}
                          >
                            <Minus className="size-3" />
                          </button>
                          <span className="px-2 font-mono tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.componentId, item.quantity + 1)}
                            className="size-6 rounded-full flex items-center justify-center hover:bg-base-200 transition-colors cursor-pointer"
                            aria-label={`Increase quantity for ${comp?.name || 'part'}`}
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="size-7 rounded-full flex items-center justify-center text-base-content/45 hover:text-error hover:bg-error/10 transition-colors cursor-pointer"
                          onClick={() => updateQty(item.componentId, 0)}
                          aria-label="Remove part"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button type="button" className="btn-arch justify-center" onClick={saveKit} disabled={saving}>
                <Save className="size-3.5" /> {saving ? 'Saving...' : kitId ? 'Update' : 'Save Kit'}
              </button>
              <button
                type="button"
                className="btn-arch-solid justify-center"
                onClick={handleResolveToCart}
                disabled={saving}
              >
                <ShoppingCart className="size-3.5" />
                <span>Add to Cart</span>
                <ArrowRight className="size-3" />
              </button>
            </div>
          </div>

          {/* Step 2: Component Library */}
          <div className="surface-soft p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-base-content/60">
                Step 02 · Component Library
              </h2>
              <label className="input input-xs input-bordered rounded-full flex items-center gap-1.5 w-44 bg-base-100 border-base-300/60">
                <Search className="size-3 text-base-content/50 shrink-0" />
                <input
                  type="search"
                  className="grow bg-transparent outline-none"
                  placeholder="Filter parts..."
                  value={partSearch}
                  onChange={(e) => setPartSearch(e.target.value)}
                  aria-label="Search parts"
                />
              </label>
            </div>

            <AnimatedTabs
              variant="underline"
              ariaLabel="Component categories"
              activeId={partCategory}
              onChange={setPartCategory}
              tabs={PART_CATEGORIES.map((cat) => ({ id: cat, label: cat }))}
            />

            <div key={partCategory} className="animate-page-enter space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredParts.map((p) => {
                const img = getComponentImage(p);
                const qtyInKit = qtyByPartId.get(p._id) || 0;
                return (
                  <div
                    key={p._id}
                    className="rounded-xl px-2.5 py-2 hover:bg-base-100/85 hover:shadow-sm transition-all flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {img && (
                        <img
                          src={img}
                          alt={p.name}
                          className="size-11 rounded-xl object-cover shadow-sm bg-base-200 shrink-0"
                          loading="lazy"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{p.name}</div>
                        <div className="text-[10px] text-base-content/55 font-mono tabular-nums">
                          {p.specs?.logicVoltage != null ? `${p.specs.logicVoltage}V` : 'Passive'}
                          {p.specs?.interfaces?.length ? ` · ${p.specs.interfaces.join('/').toUpperCase()}` : ''}
                          {p.specs?.defaultI2cAddress ? ` · ${p.specs.defaultI2cAddress}` : ''}
                          {p.specs?.currentDrawMa ? ` · ${p.specs.currentDrawMa}mA` : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`shrink-0 px-3 py-1.5 rounded-full text-xs inline-flex items-center gap-1 transition-all duration-150 active:scale-90 cursor-pointer ${
                        qtyInKit > 0
                          ? 'bg-primary text-primary-content font-medium shadow-sm'
                          : 'bg-base-100 shadow-sm hover:bg-primary hover:text-primary-content'
                      }`}
                      onClick={() => addPart(p)}
                    >
                      <Plus className="size-3" />
                      <span key={qtyInKit} className={qtyInKit > 0 ? 'animate-pop' : ''}>
                        {qtyInKit > 0 ? `×${qtyInKit}` : 'Add'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Sticky Live Compatibility Analysis */}
        <div className="lg:col-span-7 lg:sticky lg:top-20 rounded-3xl bg-base-100 shadow-md p-6 sm:p-8">
          {report ? (
            <CompatibilityReport
              report={report}
              checking={checking}
              totalParts={totalPartCount}
              onCopyBom={handleCopyBom}
              hasLevelShifter={hasLevelShifter}
              onQuickAddLevelShifter={() => addPart(levelShifter)}
            />
          ) : (
            <LoadingSpinner label="Evaluating kit compatibility..." />
          )}
        </div>
      </div>

      {resolvedModal && (
        <KitToCartModal
          resolvedData={resolvedModal}
          onClose={() => setResolvedModal(null)}
          onConfirm={handleConfirmKitToCart}
          submitting={addingKit}
        />
      )}
    </div>
  );
}
