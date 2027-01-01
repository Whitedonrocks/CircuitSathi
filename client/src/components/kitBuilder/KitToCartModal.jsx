import { useState } from 'react';
import { ShoppingCart, X, AlertCircle } from 'lucide-react';
import { formatNpr, getListingImage } from '../../utils/format';

/**
 * REQ-21: Review auto-selected lowest-priced seller listings for a saved kit,
 * allow swapping sellers or toggling sale/rent, and show unavailable components.
 */
export default function KitToCartModal({ resolvedData, onClose, onConfirm, submitting }) {
  const [selections, setSelections] = useState(() =>
    (resolvedData?.resolved || []).map((entry) => ({
      componentId: entry.componentId,
      componentName: entry.componentName,
      quantity: entry.quantity,
      listingId: entry.selectedListing._id,
      mode: entry.defaultMode,
      alternatives: entry.alternatives,
      rentalStartDate: '',
      rentalEndDate: '',
    }))
  );

  const updateRow = (idx, patch) => {
    setSelections((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleSubmit = () => {
    const payload = selections.map((s) => ({
      listingId: s.listingId,
      mode: s.mode,
      quantity: s.quantity,
      rentalStartDate: s.mode === 'rent' ? s.rentalStartDate : null,
      rentalEndDate: s.mode === 'rent' ? s.rentalEndDate : null,
    }));
    onConfirm(payload);
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-3xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">Add Kit to Cart — Select Seller Listings</h3>
          <button type="button" className="btn btn-sm btn-ghost btn-circle" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        {selections.length > 0 ? (
          <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
            {selections.map((row, idx) => {
              const current = row.alternatives.find((a) => a._id === row.listingId) || row.alternatives[0];
              return (
                <div key={row.componentId} className="border border-base-300 rounded-lg p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {getListingImage(current) && (
                        <img
                          src={getListingImage(current)}
                          alt=""
                          className="size-10 rounded-lg object-cover border border-base-300 bg-base-200 shrink-0"
                        />
                      )}
                      <span className="font-semibold text-sm truncate">
                        {row.componentName} <span className="text-base-content/60 font-normal">×{row.quantity}</span>
                      </span>
                    </div>
                    {current.listingType === 'both' ? (
                      <div className="inline-flex items-center rounded-full bg-base-200 p-1 gap-1">
                        <button
                          type="button"
                          onClick={() => updateRow(idx, { mode: 'sale' })}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-all tactile cursor-pointer ${
                            row.mode === 'sale'
                              ? 'bg-primary text-primary-content shadow-sm'
                              : 'text-base-content/70 hover:text-base-content'
                          }`}
                        >
                          Buy Permanently ({formatNpr(current.salePrice)})
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRow(idx, { mode: 'rent' })}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-all tactile cursor-pointer ${
                            row.mode === 'rent'
                              ? 'bg-primary text-primary-content shadow-sm'
                              : 'text-base-content/70 hover:text-base-content'
                          }`}
                        >
                          Rent ({formatNpr(current.dailyRate)}/d)
                        </button>
                      </div>
                    ) : (
                      <span className="rounded-full bg-base-200 px-3 py-1 text-xs font-medium">
                        {current.listingType === 'sale'
                          ? `Buy Permanently (${formatNpr(current.salePrice)})`
                          : `Rent (${formatNpr(current.dailyRate)}/day)`}
                      </span>
                    )}
                  </div>

                  <select
                    className="select select-sm select-bordered w-full"
                    value={row.listingId}
                    onChange={(e) => {
                      const next = row.alternatives.find((a) => a._id === e.target.value);
                      const nextMode =
                        next?.listingType === 'rent'
                          ? 'rent'
                          : next?.listingType === 'sale'
                            ? 'sale'
                            : row.mode;
                      updateRow(idx, { listingId: e.target.value, mode: nextMode });
                    }}
                  >
                    {row.alternatives.map((alt) => (
                      <option key={alt._id} value={alt._id}>
                        {alt.title} — {alt.sellerId?.name} (
                        {alt.salePrice != null ? `Buy ${formatNpr(alt.salePrice)}` : ''}
                        {alt.salePrice != null && alt.dailyRate != null ? ' / ' : ''}
                        {alt.dailyRate != null ? `Rent ${formatNpr(alt.dailyRate)}/d` : ''})
                      </option>
                    ))}
                  </select>

                  {row.mode === 'rent' && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="text-xs space-y-1">
                        <span>Start Date</span>
                        <input
                          type="date"
                          className="input input-xs input-bordered w-full"
                          value={row.rentalStartDate}
                          onChange={(e) => updateRow(idx, { rentalStartDate: e.target.value })}
                        />
                      </label>
                      <label className="text-xs space-y-1">
                        <span>End Date</span>
                        <input
                          type="date"
                          className="input input-xs input-bordered w-full"
                          value={row.rentalEndDate}
                          onChange={(e) => updateRow(idx, { rentalEndDate: e.target.value })}
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-base-content/70 py-4">No approved listings are currently available from other sellers for this kit.</p>
        )}

        {resolvedData?.unavailable?.length > 0 && (
          <div className="alert alert-warning text-xs mt-4 items-start">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Unavailable Items ({resolvedData.unavailable.length})</p>
              <ul className="list-disc ml-4">
                {resolvedData.unavailable.map((u) => (
                  <li key={u.componentId}>
                    {u.name} (×{u.quantity}) — {u.reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="modal-action">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancel
          </button>
          {selections.length > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm gap-2"
              disabled={submitting}
              onClick={handleSubmit}
            >
              <ShoppingCart className="w-4 h-4" />
              {submitting ? 'Adding...' : `Add ${selections.length} Item(s) to Cart`}
            </button>
          )}
        </div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>
  );
}
