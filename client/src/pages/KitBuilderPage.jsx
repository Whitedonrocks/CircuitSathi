import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Save, ShoppingCart, FolderOpen, Cpu, Check } from 'lucide-react';
import { componentsApi, kitsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { usePreferences } from '../context/PreferencesContext';
import CompatibilityReport from '../components/kitBuilder/CompatibilityReport';
import CompatibilityBadge from '../components/common/CompatibilityBadge';
import KitToCartModal from '../components/kitBuilder/KitToCartModal';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { getComponentImage } from '../utils/format';
import { usePageTitle } from '../hooks/usePageTitle';

const PART_CATEGORIES = ['All', 'Sensor', 'Display', 'Actuator', 'Communication', 'Accessory'];

export default function KitBuilderPage() {
  usePageTitle('Project Kit Builder & Compatibility Checker', 'Pick a microcontroller board, add sensors and modules, and automatically verify voltage, pins, I2C addresses, and current.');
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
        setBoards(bList);
        setParts(pRes.data.data || []);
        const preferred = bList.find((b) => b.slug === prefs.defaultBoardSlug);
        if (preferred) setBoardId(preferred._id);
        else if (bList[0]) setBoardId(bList[0]._id);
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

  const saveKit = async () => {
    if (!user) {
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

  if (loading) return <LoadingSpinner label="Loading datasheet-verified components..." />;

  const partMap = new Map(parts.map((p) => [p._id, p]));
  const filteredParts = parts.filter((p) => {
    const matchCat = partCategory === 'All' || p.category === partCategory;
    const matchQuery =
      p.name.toLowerCase().includes(partSearch.toLowerCase()) ||
      p.category.toLowerCase().includes(partSearch.toLowerCase());
    return matchCat && matchQuery;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Cpu className="size-6 text-primary" /> Project Kit Builder
          </h1>
          <p className="text-sm text-base-content/70">
            Step-by-step automated voltage, interface, pin budget, I2C address &amp; current checker.
          </p>
        </div>

        <ul className="steps steps-horizontal text-xs">
          <li className="step step-primary">1. Board</li>
          <li className={`step ${selectedParts.length > 0 ? 'step-primary' : ''}`}>2. Parts</li>
          <li className={`step ${report ? 'step-primary' : ''}`}>3. Check</li>
          <li className="step">4. Cart</li>
        </ul>
      </div>

      {/* Saved Kits bar */}
      {user && savedKits.length > 0 && (
        <div className="bg-base-200 border border-base-300 rounded-box p-3 space-y-2">
          <div className="text-xs font-semibold flex items-center gap-1.5">
            <FolderOpen className="size-4" /> Your Saved Kits
          </div>
          <div className="flex flex-wrap gap-2">
            {savedKits.map((k) => (
              <div key={k._id} className="join">
                <button
                  type="button"
                  onClick={() => loadKit(k)}
                  className={`btn btn-xs join-item ${kitId === k._id ? 'btn-primary' : 'btn-outline border-base-300'}`}
                >
                  {k.title}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSavedKit(k._id)}
                  className="btn btn-xs join-item btn-ghost text-error"
                  aria-label={`Delete ${k.title}`}
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 1: Visual Board Cards */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-bold">Step 1: Choose Main Microcontroller Board</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {boards.map((b) => {
            const active = boardId === b._id;
            const img = getComponentImage(b);
            return (
              <button
                key={b._id}
                type="button"
                onClick={() => setBoardId(b._id)}
                className={`text-left rounded-box border overflow-hidden transition-colors flex flex-col ${
                  active
                    ? 'border-primary bg-primary/10 shadow-sm'
                    : 'border-base-300 bg-base-100 hover:border-primary/60'
                }`}
              >
                {img && (
                  <div className="h-24 w-full bg-base-200 overflow-hidden">
                    <img src={img} alt={b.name} className="w-full h-full object-cover" loading="lazy" />
                  </div>
                )}
                <div className="p-2.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-1">
                    <span className="font-bold text-xs leading-snug">{b.name}</span>
                    {active && <Check className="size-4 text-primary shrink-0" />}
                  </div>
                  <div className="flex flex-wrap gap-1 tabular-nums">
                    <span className={`badge badge-xs ${b.specs?.logicVoltage === 5 ? 'badge-warning' : 'badge-info'}`}>
                      {b.specs?.logicVoltage}V logic
                    </span>
                    <span className="badge badge-ghost badge-xs">
                      {b.boardSpecs?.digitalPins}D / {b.boardSpecs?.analogPins}A
                    </span>
                  </div>
                  <div className="text-[11px] text-base-content/65 tabular-nums">
                    5V: {b.boardSpecs?.maxCurrent5vMa}mA · 3.3V: {b.boardSpecs?.maxCurrent3v3Ma}mA
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Parts Picker & Selected Kit */}
        <div className="lg:col-span-5 space-y-4">
          <div className="card bg-base-100 border border-base-300 shadow-sm p-4 space-y-3">
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Kit Name</span>
              <input
                type="text"
                className="input input-sm input-bordered w-full"
                placeholder="e.g. Smart Greenhouse Monitor"
                value={kitTitle}
                onChange={(e) => setKitTitle(e.target.value)}
              />
            </label>

            <div className="space-y-2 pt-2 border-t border-base-200">
              <div className="text-sm font-semibold tabular-nums">Selected Parts ({selectedParts.length})</div>
              {selectedParts.length === 0 ? (
                <p className="text-xs text-base-content/60">Click &quot;Add&quot; on components below to assemble your kit.</p>
              ) : (
                <ul className="space-y-1.5">
                  {selectedParts.map((item) => {
                    const comp = partMap.get(item.componentId);
                    const img = getComponentImage(comp);
                    return (
                      <li key={item.componentId} className="flex items-center justify-between gap-2 bg-base-200 rounded-lg px-2 py-1.5 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          {img && (
                            <img src={img} alt="" className="size-8 rounded object-cover border border-base-300 shrink-0" />
                          )}
                          <span className="truncate font-medium">{comp?.name || 'Component'}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="number"
                            min={1}
                            max={20}
                            className="input input-xs input-bordered w-14 text-center tabular-nums"
                            value={item.quantity}
                            onChange={(e) => updateQty(item.componentId, Number(e.target.value))}
                            aria-label={`Quantity for ${comp?.name || 'component'}`}
                          />
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost text-error"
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
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button type="button" className="btn btn-sm btn-outline flex-1 gap-1.5" onClick={saveKit} disabled={saving}>
                <Save className="size-4" /> {saving ? 'Saving...' : kitId ? 'Update Kit' : 'Save Kit'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary flex-1 gap-1.5"
                onClick={handleResolveToCart}
                disabled={saving}
              >
                <ShoppingCart className="size-4" /> Add Kit to Cart
              </button>
            </div>
          </div>

          <div className="card bg-base-100 border border-base-300 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Step 2: Add Components</h2>
              <input
                type="search"
                className="input input-xs input-bordered w-40"
                placeholder="Search parts..."
                value={partSearch}
                onChange={(e) => setPartSearch(e.target.value)}
                aria-label="Search parts"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {PART_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPartCategory(cat)}
                  className={`btn btn-xs rounded-full ${
                    partCategory === cat ? 'btn-primary' : 'btn-ghost'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
              {filteredParts.map((p) => {
                const img = getComponentImage(p);
                return (
                  <div key={p._id} className="flex items-center justify-between gap-2 border border-base-200 hover:border-base-300 rounded-lg p-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {img && (
                        <img
                          src={img}
                          alt={p.name}
                          className="size-11 rounded-lg object-cover border border-base-300 bg-base-200 shrink-0"
                          loading="lazy"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{p.name}</div>
                        <div className="text-[11px] text-base-content/65 font-mono">
                          {p.category}
                          {p.specs?.logicVoltage != null ? ` · ${p.specs.logicVoltage}V` : ''}
                          {p.specs?.interfaces?.length ? ` · ${p.specs.interfaces.join('/').toUpperCase()}` : ''}
                          {p.specs?.defaultI2cAddress ? ` · ${p.specs.defaultI2cAddress}` : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-xs btn-outline btn-primary shrink-0 gap-1"
                      onClick={() => addPart(p)}
                    >
                      <Plus className="size-3" /> Add
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Compatibility Engine Output */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Step 3: Live Compatibility Analysis</h2>
            {checking && <span className="loading loading-spinner loading-xs text-primary" />}
            {!checking && report && <CompatibilityBadge status={report.overallStatus} size="sm" />}
          </div>
          {report ? (
            <CompatibilityReport report={report} />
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
