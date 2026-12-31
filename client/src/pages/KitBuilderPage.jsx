import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Save, ShoppingCart, FolderOpen, Cpu } from 'lucide-react';
import { componentsApi, kitsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import CompatibilityReport from '../components/kitBuilder/CompatibilityReport';
import CompatibilityBadge from '../components/common/CompatibilityBadge';
import KitToCartModal from '../components/kitBuilder/KitToCartModal';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { usePageTitle } from '../hooks/usePageTitle';

export default function KitBuilderPage() {
  usePageTitle('Project Kit Builder & Compatibility Checker', 'Pick a microcontroller board, add sensors and modules, and automatically verify voltage, pins, I2C addresses, and current.');
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [boards, setBoards] = useState([]);
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [kitId, setKitId] = useState(null);
  const [kitTitle, setKitTitle] = useState('');
  const [boardId, setBoardId] = useState('');
  const [selectedParts, setSelectedParts] = useState([]); // [{ componentId, quantity }]
  const [partSearch, setPartSearch] = useState('');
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
        if (bList[0]) setBoardId(bList[0]._id);
      })
      .finally(() => setLoading(false));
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

  // Live compatibility check whenever board or parts change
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
  const filteredParts = parts.filter(
    (p) =>
      p.name.toLowerCase().includes(partSearch.toLowerCase()) ||
      p.category.toLowerCase().includes(partSearch.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Cpu className="w-6 h-6 text-primary" /> Project Kit Builder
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
        <div className="bg-base-200 rounded-box p-3 space-y-2">
          <div className="text-xs font-semibold flex items-center gap-1.5">
            <FolderOpen className="w-4 h-4" /> Your Saved Kits
          </div>
          <div className="flex flex-wrap gap-2">
            {savedKits.map((k) => (
              <div key={k._id} className="join">
                <button
                  type="button"
                  onClick={() => loadKit(k)}
                  className={`btn btn-xs join-item ${kitId === k._id ? 'btn-primary' : 'btn-outline'}`}
                >
                  {k.title}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSavedKit(k._id)}
                  className="btn btn-xs join-item btn-ghost text-error"
                  aria-label={`Delete ${k.title}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Board & Parts Picker */}
        <div className="lg:col-span-5 space-y-4">
          <div className="card bg-base-100 border border-base-300 p-4 space-y-3">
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

            <label className="block space-y-1">
              <span className="text-sm font-semibold">Step 1: Select Main Board</span>
              <select
                className="select select-sm select-bordered w-full"
                value={boardId}
                onChange={(e) => setBoardId(e.target.value)}
              >
                {boards.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name} ({b.specs?.logicVoltage}V · {b.boardSpecs?.digitalPins}D / {b.boardSpecs?.analogPins}A)
                  </option>
                ))}
              </select>
            </label>

            {/* Current Kit Parts */}
            <div className="space-y-2 pt-2 border-t border-base-200">
              <div className="text-sm font-semibold">Selected Parts ({selectedParts.length})</div>
              {selectedParts.length === 0 ? (
                <p className="text-xs text-base-content/60">Click &quot;Add&quot; on components below to assemble your kit.</p>
              ) : (
                <ul className="space-y-1.5">
                  {selectedParts.map((item) => {
                    const comp = partMap.get(item.componentId);
                    return (
                      <li key={item.componentId} className="flex items-center justify-between gap-2 bg-base-200 rounded px-2.5 py-1.5 text-xs">
                        <span className="truncate font-medium">{comp?.name || 'Component'}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="number"
                            min={1}
                            max={20}
                            className="input input-xs input-bordered w-14 text-center"
                            value={item.quantity}
                            onChange={(e) => updateQty(item.componentId, Number(e.target.value))}
                          />
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost text-error"
                            onClick={() => updateQty(item.componentId, 0)}
                            aria-label="Remove part"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : kitId ? 'Update Kit' : 'Save Kit'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary flex-1 gap-1.5"
                onClick={handleResolveToCart}
                disabled={saving}
              >
                <ShoppingCart className="w-4 h-4" /> Add Kit to Cart
              </button>
            </div>
          </div>

          {/* Part catalog list */}
          <div className="card bg-base-100 border border-base-300 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Step 2: Add Components</h2>
              <input
                type="search"
                className="input input-xs input-bordered w-40"
                placeholder="Search parts..."
                value={partSearch}
                onChange={(e) => setPartSearch(e.target.value)}
              />
            </div>
            <div className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
              {filteredParts.map((p) => (
                <div key={p._id} className="flex items-center justify-between gap-2 border border-base-200 rounded-lg p-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{p.name}</div>
                    <div className="text-[11px] text-base-content/65">
                      {p.category}
                      {p.specs?.logicVoltage != null ? ` · ${p.specs.logicVoltage}V` : ''}
                      {p.specs?.interfaces?.length ? ` · ${p.specs.interfaces.join('/').toUpperCase()}` : ''}
                      {p.specs?.defaultI2cAddress ? ` · ${p.specs.defaultI2cAddress}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-xs btn-outline btn-primary shrink-0 gap-1"
                    onClick={() => addPart(p)}
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                </div>
              ))}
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
