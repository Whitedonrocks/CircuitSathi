import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pause, Play, Trash2, Edit, ShieldAlert, Send } from 'lucide-react';
import { componentsApi, listingsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import ImageUploader from '../components/common/ImageUploader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import AnimatedTabs from '../components/common/AnimatedTabs';
import { formatNpr, getListingImage, statusBadgeMeta } from '../utils/format';
import { usePageTitle } from '../hooks/usePageTitle';

const EMPTY_FORM = {
  componentId: '',
  title: '',
  description: '',
  condition: 'like_new',
  listingType: 'sale',
  salePrice: '',
  dailyRate: '',
  deposit: '',
  maxRentalDays: '30',
  totalQuantity: '1',
  photos: [],
};

export default function SellerDashboardPage() {
  usePageTitle('Seller Dashboard');
  const { showToast } = useToast();

  const [tab, setTab] = useState('listings');
  const [listings, setListings] = useState([]);
  const [components, setComponents] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);

  const [reqForm, setReqForm] = useState({ name: '', category: 'Sensor', datasheetUrl: '', notes: '' });

  const loadData = useCallback(async () => {
    try {
      const [lRes, cRes] = await Promise.all([listingsApi.mine(), componentsApi.list()]);
      setListings(lRes.data.data || []);
      const comps = cRes.data.data || [];
      setComponents(comps);
      setForm((prev) => ({ ...prev, componentId: prev.componentId || comps[0]?._id || '' }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitListing = async (e) => {
    e.preventDefault();
    if (!form.photos || form.photos.length === 0) {
      setPhotoError('Please upload at least 1 clear photo of your item before submitting (REQ-5).');
      showToast('Upload at least 1 photo of your product.', 'warning');
      return;
    }
    setPhotoError('');
    setSaving(true);
    try {
      const payload = {
        componentId: form.componentId,
        title: form.title,
        description: form.description,
        condition: form.condition,
        listingType: form.listingType,
        totalQuantity: Number(form.totalQuantity),
        photos: form.photos,
        salePrice: form.listingType === 'rent' ? null : Number(form.salePrice),
        dailyRate: form.listingType === 'sale' ? null : Number(form.dailyRate),
        deposit: form.listingType === 'sale' ? null : Number(form.deposit),
        maxRentalDays: form.listingType === 'sale' ? null : Number(form.maxRentalDays),
      };
      if (editingId) {
        const res = await listingsApi.update(editingId, payload);
        showToast(res.data.message || 'Listing updated.', res.data.resetToPending ? 'warning' : 'success');
      } else {
        await listingsApi.create(payload);
        showToast('Listing submitted for admin approval!', 'success');
      }
      setEditingId(null);
      setForm({ ...EMPTY_FORM, componentId: components[0]?._id || '' });
      setTab('listings');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (l) => {
    setEditingId(l._id);
    setForm({
      componentId: l.componentId?._id || l.componentId,
      title: l.title,
      description: l.description,
      condition: l.condition,
      listingType: l.listingType,
      salePrice: l.salePrice ?? '',
      dailyRate: l.dailyRate ?? '',
      deposit: l.deposit ?? '',
      maxRentalDays: l.maxRentalDays ?? '30',
      totalQuantity: String(l.totalQuantity),
      photos: l.photos || [],
    });
    setTab('create');
  };

  const handlePause = async (id) => {
    try {
      await listingsApi.togglePause(id);
      await loadData();
      showToast('Listing visibility updated.', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this listing?')) return;
    try {
      await listingsApi.remove(id);
      await loadData();
      showToast('Listing removed.', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleComponentRequest = async (e) => {
    e.preventDefault();
    try {
      await componentsApi.request(reqForm);
      showToast('Component request submitted to Admin!', 'success');
      setReqForm({ name: '', category: 'Sensor', datasheetUrl: '', notes: '' });
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading seller dashboard..." />;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight">Seller Dashboard</h1>
          <p className="text-sm text-base-content/70">Manage your sale/rental listings and request missing components.</p>
        </div>
        <AnimatedTabs
          ariaLabel="Seller dashboard tabs"
          activeId={tab}
          onChange={(nextId) => {
            if (nextId === 'create' && tab !== 'create') {
              setEditingId(null);
              setForm({ ...EMPTY_FORM, componentId: components[0]?._id || '' });
            }
            setTab(nextId);
          }}
          tabs={[
            { id: 'listings', label: 'My Listings', badge: listings.length },
            { id: 'create', label: editingId ? 'Edit Listing' : 'Create Listing' },
            { id: 'request', label: 'Request Component' },
          ]}
        />
      </div>

      <div key={tab} className="animate-page-enter">
      {tab === 'listings' && (
        <div className="space-y-3">
          {listings.length === 0 ? (
            <div className="surface-soft p-10 text-center space-y-3">
              <p className="text-sm text-base-content/70">You haven&apos;t listed any components yet.</p>
              <button type="button" className="btn-arch-solid mx-auto" onClick={() => setTab('create')}>
                <Plus className="size-4" /> Create Your First Listing
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto bg-base-100 rounded-2xl shadow-sm p-2">
              <table className="table table-sm">
                <thead>
                  <tr className="border-base-300/50">
                    <th>Title</th>
                    <th>Type</th>
                    <th>Pricing</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {listings.map((l) => {
                    const meta = statusBadgeMeta(l.status);
                    return (
                      <tr key={l._id} className="hover:bg-base-200/50 transition-colors border-base-300/40">
                        <td>
                          <div className="flex items-center gap-3">
                            {getListingImage(l) && (
                              <img
                                src={getListingImage(l)}
                                alt=""
                                className="size-11 rounded-xl object-cover shadow-sm bg-base-200 shrink-0"
                              />
                            )}
                            <div>
                              <Link to={`/listings/${l._id}`} className="font-semibold hover:text-primary transition-colors">{l.title}</Link>
                              <div className="text-[11px] text-base-content/60">{l.componentId?.name}</div>
                              {l.rejectionReason && (
                                <div className="text-[11px] text-error">Reason: {l.rejectionReason}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="rounded-full bg-base-200/80 px-2.5 py-0.5 uppercase text-[10px] font-mono">
                            {l.listingType}
                          </span>
                        </td>
                        <td className="text-xs font-mono tabular-nums">
                          {l.salePrice != null && <div>Sale: {formatNpr(l.salePrice)}</div>}
                          {l.dailyRate != null && <div>Rent: {formatNpr(l.dailyRate)}/d (dep {formatNpr(l.deposit)})</div>}
                        </td>
                        <td className="text-xs font-mono tabular-nums">{l.availableQuantity} / {l.totalQuantity}</td>
                        <td><span className={`badge ${meta.cls} badge-xs rounded-full`}>{meta.label}</span></td>
                        <td className="text-right space-x-1 whitespace-nowrap">
                          <button type="button" className="btn btn-xs btn-circle btn-ghost hover:bg-base-200" onClick={() => startEdit(l)} aria-label="Edit">
                            <Edit className="size-3.5" />
                          </button>
                          {(l.status === 'approved' || l.status === 'paused') && (
                            <button type="button" className="btn btn-xs btn-circle btn-ghost hover:bg-base-200" onClick={() => handlePause(l._id)} aria-label="Pause or resume">
                              {l.status === 'approved' ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                            </button>
                          )}
                          <button type="button" className="btn btn-xs btn-circle btn-ghost text-error hover:bg-error/10" onClick={() => handleDelete(l._id)} aria-label="Delete">
                            <Trash2 className="size-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'create' && (
        <form onSubmit={handleSubmitListing} className="surface-soft p-6 sm:p-8 space-y-5 max-w-3xl">
          <div className="rounded-2xl bg-warning/15 px-4 py-3 flex items-start gap-2.5 text-xs text-base-content">
            <ShieldAlert className="size-4 shrink-0 text-warning mt-0.5" />
            <span>
              <strong>Safety Policy (REQ-52):</strong> Mains-voltage modules (220V/240V AC), damaged lithium batteries, and &quot;damaged&quot; condition listings are prohibited. Substantive edits to approved listings reset status to <em>Pending</em>.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Verified Component *</span>
              <select
                required
                className="select select-sm select-bordered w-full"
                value={form.componentId}
                onChange={(e) => setForm({ ...form, componentId: e.target.value })}
              >
                {components.map((c) => (
                  <option key={c._id} value={c._id}>{c.name} ({c.category})</option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold">Listing Type *</span>
              <select
                className="select select-sm select-bordered w-full"
                value={form.listingType}
                onChange={(e) => setForm({ ...form, listingType: e.target.value })}
              >
                <option value="sale">Sale Only</option>
                <option value="rent">Rent Only</option>
                <option value="both">Both Sale &amp; Rent</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold">Listing Title *</span>
            <input
              required
              minLength={3}
              className="input input-sm input-bordered w-full"
              placeholder="e.g. ESP32 DevKit V1 (Headers Soldered, Tested)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold">Description *</span>
            <textarea
              required
              minLength={10}
              rows={3}
              className="textarea textarea-bordered w-full text-sm"
              placeholder="Include usage history, accessories included, and testing notes..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Condition *</span>
              <select
                className="select select-sm select-bordered w-full"
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value })}
              >
                <option value="new">Brand New</option>
                <option value="like_new">Used — Like New</option>
                <option value="good">Used — Good</option>
                <option value="fair">Used — Fair</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold">Quantity *</span>
              <input
                type="number"
                required
                min={1}
                className="input input-sm input-bordered w-full"
                value={form.totalQuantity}
                onChange={(e) => setForm({ ...form, totalQuantity: e.target.value })}
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(form.listingType === 'sale' || form.listingType === 'both') && (
              <label className="block space-y-1">
                <span className="text-xs font-semibold">Sale Price (NPR) *</span>
                <input
                  type="number"
                  required
                  min={1}
                  className="input input-sm input-bordered w-full"
                  value={form.salePrice}
                  onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                />
              </label>
            )}
            {(form.listingType === 'rent' || form.listingType === 'both') && (
              <>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Daily Rate (NPR) *</span>
                  <input
                    type="number"
                    required
                    min={1}
                    className="input input-sm input-bordered w-full"
                    value={form.dailyRate}
                    onChange={(e) => setForm({ ...form, dailyRate: e.target.value })}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Deposit (NPR) *</span>
                  <input
                    type="number"
                    required
                    min={0}
                    className="input input-sm input-bordered w-full"
                    value={form.deposit}
                    onChange={(e) => setForm({ ...form, deposit: e.target.value })}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Max Days *</span>
                  <input
                    type="number"
                    required
                    min={1}
                    max={180}
                    className="input input-sm input-bordered w-full"
                    value={form.maxRentalDays}
                    onChange={(e) => setForm({ ...form, maxRentalDays: e.target.value })}
                  />
                </label>
              </>
            )}
          </div>

          <ImageUploader
            photos={form.photos}
            required
            error={photoError}
            onChange={(p) => {
              setForm({ ...form, photos: p });
              if (p.length > 0) setPhotoError('');
            }}
          />

          {(() => {
            const selectedComp = components.find((c) => c._id === form.componentId);
            if (!selectedComp) return null;
            return (
              <div className="rounded-2xl bg-base-100 shadow-sm hover:shadow-md transition-shadow p-3.5 flex items-center gap-3.5 text-xs">
                {selectedComp.imageUrl && (
                  <img
                    src={selectedComp.imageUrl}
                    alt={selectedComp.name}
                    className="size-14 rounded-xl object-cover bg-base-200 shadow-sm shrink-0"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider">
                      Spec Ref
                    </span>
                    <span className="font-semibold truncate text-sm">{selectedComp.name}</span>
                  </div>
                  <div className="text-base-content/65 font-mono text-[11px]">
                    {selectedComp.category}
                    {selectedComp.specs?.logicVoltage != null ? ` · ${selectedComp.specs.logicVoltage}V` : ''}
                    {selectedComp.specs?.interfaces?.length ? ` · ${selectedComp.specs.interfaces.join('/').toUpperCase()}` : ''}
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button type="submit" className="btn-arch-solid !py-2.5 !px-6" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Submit Listing for Approval'}
            </button>
            <button
              type="button"
              className="rounded-full px-5 py-2 text-xs font-medium text-base-content/70 hover:text-base-content hover:bg-base-100/80 transition-colors cursor-pointer"
              onClick={() => setTab('listings')}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {tab === 'request' && (
        <form onSubmit={handleComponentRequest} className="surface-soft p-6 sm:p-8 space-y-4 max-w-xl">
          <h2 className="font-display font-bold text-base">Request a Missing Catalog Component (REQ-9)</h2>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Component Name *</span>
            <input
              required
              className="input input-sm input-bordered w-full bg-base-100"
              placeholder="e.g. VL53L0X Time-of-Flight Sensor"
              value={reqForm.name}
              onChange={(e) => setReqForm({ ...reqForm, name: e.target.value })}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Category *</span>
            <input
              required
              className="input input-sm input-bordered w-full bg-base-100"
              value={reqForm.category}
              onChange={(e) => setReqForm({ ...reqForm, category: e.target.value })}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Datasheet URL</span>
            <input
              type="url"
              className="input input-sm input-bordered w-full bg-base-100"
              placeholder="https://..."
              value={reqForm.datasheetUrl}
              onChange={(e) => setReqForm({ ...reqForm, datasheetUrl: e.target.value })}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Notes</span>
            <textarea
              className="textarea textarea-bordered w-full text-sm bg-base-100"
              placeholder="Logic voltage, interface, I2C address if known..."
              value={reqForm.notes}
              onChange={(e) => setReqForm({ ...reqForm, notes: e.target.value })}
            />
          </label>
          <button type="submit" className="btn-arch-solid !py-2.5 !px-6 w-fit">
            <Send className="size-3.5" /> Submit Request
          </button>
        </form>
      )}
      </div>
    </div>
  );
}
