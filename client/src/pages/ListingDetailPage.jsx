import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ShoppingCart, ShoppingBag, ExternalLink, Calendar, UserCheck, ArrowLeft, Check } from 'lucide-react';
import { cartApi, listingsApi, reviewsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import RatingStars from '../components/common/RatingStars';
import ComponentVisual from '../components/common/ComponentVisual';
import ListingCard from '../components/catalog/ListingCard';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { conditionLabel, formatDate, formatNpr, getComponentImage } from '../utils/format';
import { clearPendingCartItem, getPendingCartItem, setPendingCartItem } from '../utils/pendingCart';
import { usePageTitle } from '../hooks/usePageTitle';

export default function ListingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const { showToast } = useToast();

  const [listing, setListing] = useState(null);
  const [activePhoto, setActivePhoto] = useState(0);
  const [recs, setRecs] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('sale');
  const [quantity, setQuantity] = useState(1);
  const [rentalStartDate, setRentalStartDate] = useState('');
  const [rentalEndDate, setRentalEndDate] = useState('');
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  usePageTitle(listing?.title || 'Listing Details', listing?.description?.slice(0, 140));

  useEffect(() => {
    setLoading(true);
    setActivePhoto(0);
    Promise.all([
      listingsApi.get(id),
      listingsApi.recommendations(id).catch(() => ({ data: { data: [] } })),
      reviewsApi.forListing(id).catch(() => ({ data: { data: [] } })),
    ])
      .then(([lRes, rRes, revRes]) => {
        const l = lRes.data.data;
        setListing(l);

        const autoAdded = location.state?.autoAdded;
        const pending = getPendingCartItem();
        const saved =
          (autoAdded?.listingId === l._id ? autoAdded : null) ||
          (pending?.listingId === l._id ? pending : null);

        if (saved) {
          const restoredMode =
            l.listingType === 'both'
              ? saved.mode === 'rent'
                ? 'rent'
                : 'sale'
              : l.listingType === 'rent'
                ? 'rent'
                : 'sale';
          setMode(restoredMode);
          setQuantity(Math.min(Math.max(1, Number(saved.quantity) || 1), Math.max(1, l.availableQuantity || 1)));
          setRentalStartDate(saved.rentalStartDate || '');
          setRentalEndDate(saved.rentalEndDate || '');
          if (autoAdded?.listingId === l._id) {
            setJustAdded(true);
            window.setTimeout(() => setJustAdded(false), 2500);
          }
        } else {
          setMode(l.listingType === 'rent' ? 'rent' : 'sale');
          setQuantity(1);
          setRentalStartDate('');
          setRentalEndDate('');
        }

        setRecs(rRes.data.data || []);
        setReviews(revRes.data.data || []);
      })
      .catch(() => setListing(null))
      .finally(() => setLoading(false));
  }, [id, location.state]);

  if (loading) return <LoadingSpinner label="Loading listing..." />;
  if (!listing) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="text-2xl font-bold">Listing Not Found</h1>
        <Link to="/catalog" className="btn btn-primary btn-sm">Back to Catalog</Link>
      </div>
    );
  }

  const comp = listing.componentId || {};
  const specs = comp.specs || {};
  const fallbackCompImg = getComponentImage(comp);
  const photos =
    listing.photos?.length > 0
      ? listing.photos
      : fallbackCompImg
        ? [{ url: fallbackCompImg }]
        : [];
  const isOwner = user && String(user._id) === String(listing.sellerId?._id || listing.sellerId);

  let rentalDays = 0;
  let rentalFee = 0;
  let depositTotal = 0;
  if (mode === 'rent' && rentalStartDate && rentalEndDate) {
    const diff = Math.round((new Date(rentalEndDate) - new Date(rentalStartDate)) / 86400000);
    if (diff > 0) {
      rentalDays = diff;
      rentalFee = diff * Number(listing.dailyRate || 0) * quantity;
      depositTotal = Number(listing.deposit || 0) * quantity;
    }
  }

  const handleAddToCart = async () => {
    if (mode === 'rent' && rentalDays <= 0) {
      showToast('Please select valid rental start and end dates.', 'warning');
      return;
    }
    if (mode === 'rent' && listing.maxRentalDays && rentalDays > listing.maxRentalDays) {
      showToast(`Maximum rental duration for this listing is ${listing.maxRentalDays} days.`, 'warning');
      return;
    }
    if (!user) {
      setPendingCartItem({
        listingId: listing._id,
        title: listing.title,
        mode,
        quantity,
        rentalStartDate: mode === 'rent' ? rentalStartDate : null,
        rentalEndDate: mode === 'rent' ? rentalEndDate : null,
        returnTo: `/listings/${listing._id}`,
      });
      showToast('Sign in or register — your selection is saved and will be added to your cart automatically.', 'info');
      navigate('/login', { state: { from: `/listings/${listing._id}` } });
      return;
    }
    setAdding(true);
    try {
      await cartApi.addItem({
        listingId: listing._id,
        mode,
        quantity,
        rentalStartDate: mode === 'rent' ? rentalStartDate : null,
        rentalEndDate: mode === 'rent' ? rentalEndDate : null,
      });
      if (getPendingCartItem()?.listingId === listing._id) {
        clearPendingCartItem();
      }
      await refreshCart();
      showToast('Added to cart!', 'success');
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1600);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      <Link to="/catalog" className="btn btn-ghost btn-sm gap-1.5 -ml-2">
        <ArrowLeft className="size-4" /> Back to Catalog
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Photos or Schematic Visual */}
        <div className="lg:col-span-6 space-y-3">
          <div className="rounded-3xl overflow-hidden shadow-md bg-base-200 aspect-[4/3]">
            {photos.length > 0 ? (
              <img src={photos[activePhoto]?.url} alt={listing.title} className="w-full h-full object-cover" />
            ) : (
              <ComponentVisual
                category={comp.category || 'Component'}
                logicVoltage={specs.logicVoltage}
                interfaces={specs.interfaces || []}
              />
            )}
          </div>
          {photos.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {photos.map((p, idx) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => setActivePhoto(idx)}
                  className={`size-16 rounded-xl overflow-hidden shrink-0 transition-all cursor-pointer ${
                    idx === activePhoto ? 'ring-2 ring-primary shadow-md scale-[1.03]' : 'opacity-75 hover:opacity-100 shadow-sm'
                  }`}
                >
                  <img src={p.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Action */}
        <div className="lg:col-span-6 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-outline badge-sm">{comp.category}</span>
              <span className="badge badge-ghost badge-sm">{conditionLabel(listing.condition)}</span>
              {listing.status !== 'approved' && (
                <span className="badge badge-warning badge-sm">{listing.status}</span>
              )}
              <RatingStars rating={listing.avgRating} count={listing.reviewCount} size="md" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-balance">{listing.title}</h1>
            <p className="text-sm text-base-content/75 whitespace-pre-line text-pretty">{listing.description}</p>
          </div>

          {/* Seller */}
          <div className="flex items-center justify-between bg-base-200/65 rounded-2xl p-3.5 text-sm">
            <div className="flex items-center gap-3">
              <span className="size-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <UserCheck className="size-4 text-primary" />
              </span>
              <div>
                <div className="font-medium">{listing.sellerId?.name}</div>
                <div className="text-xs text-base-content/65 tabular-nums">
                  Seller Rating: {listing.sellerId?.sellerStats?.avgRating?.toFixed(1) || 'New'} ·{' '}
                  {listing.sellerId?.sellerStats?.completedOrders || 0} completed order(s)
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-base-100 px-3 py-1 shadow-sm text-xs font-medium tabular-nums">
              <span className="relative flex size-2" aria-hidden="true">
                <span className="animate-led-ring absolute inline-flex h-full w-full rounded-full bg-success" />
                <span className="relative inline-flex rounded-full size-2 bg-success" />
              </span>
              {listing.availableQuantity} in stock
            </span>
          </div>

          {/* Buy / Rent Sliding Circular Pill Switcher */}
          <div className="bg-base-100 rounded-3xl shadow-md p-6 space-y-5">
            {listing.listingType === 'both' ? (
              <div
                role="tablist"
                aria-label="Purchase or rental mode"
                className="relative grid grid-cols-2 rounded-full bg-base-200/80 p-1.5"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-full bg-primary shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    mode === 'rent' ? 'translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'sale'}
                  onClick={() => setMode('sale')}
                  className={`relative z-10 rounded-full py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-medium transition-colors duration-200 active:scale-95 ${
                    mode === 'sale'
                      ? 'text-primary-content'
                      : 'text-base-content/70 hover:text-base-content'
                  }`}
                >
                  <ShoppingBag className="size-3.5 shrink-0" />
                  <span>Buy Permanently</span>
                  <span className="font-mono tabular-nums opacity-85 hidden sm:inline">
                    {formatNpr(listing.salePrice)}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'rent'}
                  onClick={() => setMode('rent')}
                  className={`relative z-10 rounded-full py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-medium transition-colors duration-200 active:scale-95 ${
                    mode === 'rent'
                      ? 'text-primary-content'
                      : 'text-base-content/70 hover:text-base-content'
                  }`}
                  >
                  <Calendar className="size-3.5 shrink-0" />
                  <span>Rent</span>
                  <span className="font-mono tabular-nums opacity-85 hidden sm:inline">
                    {formatNpr(listing.dailyRate)}/d
                  </span>
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full bg-base-200 px-3 py-1 text-[11px] font-mono uppercase tracking-wider text-base-content/70">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                {listing.listingType === 'sale'
                  ? 'Available to buy permanently'
                  : 'Rent-only listing — refundable deposit applies'}
              </div>
            )}

            <div key={mode} className="animate-page-enter">
              {mode === 'sale' ? (
                <div className="space-y-1">
                  <div className="text-2xl font-display font-semibold text-base-content tabular-nums">
                    {formatNpr(listing.salePrice)}
                  </div>
                  <p className="text-xs text-base-content/60">
                    One-time purchase · protected in simulated escrow until receipt confirmation.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
                    <span className="text-2xl font-display font-semibold text-base-content">{formatNpr(listing.dailyRate)}/day</span>
                    <span className="text-xs text-base-content/70">
                      + {formatNpr(listing.deposit)} refundable deposit (max {listing.maxRentalDays} days)
                    </span>
                  </div>
                  {listing.listingType === 'both' && (
                    <p className="rounded-xl bg-primary/10 px-3 py-2 text-xs text-base-content/80">
                      Reaching your return deadline? You can <strong>extend the rental</strong> or{' '}
                      <strong>buy &amp; keep this item permanently</strong> right from your Order page (deposit applies toward the purchase price).
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs space-y-1">
                      <span className="flex items-center gap-1 font-medium"><Calendar className="size-3.5" /> Start Date</span>
                      <input
                        type="date"
                        className="input input-sm input-bordered w-full"
                        value={rentalStartDate}
                        min={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setRentalStartDate(e.target.value)}
                      />
                    </label>
                    <label className="text-xs space-y-1">
                      <span className="flex items-center gap-1 font-medium"><Calendar className="size-3.5" /> Return Date</span>
                      <input
                        type="date"
                        className="input input-sm input-bordered w-full"
                        value={rentalEndDate}
                        min={rentalStartDate || new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setRentalEndDate(e.target.value)}
                      />
                    </label>
                  </div>
                  {rentalDays > 0 && (
                    <div className="bg-base-200 rounded-lg p-3 text-xs space-y-1 tabular-nums animate-page-enter">
                      <div className="flex justify-between">
                        <span>Rental Fee ({rentalDays} day(s) × {quantity})</span>
                        <span>{formatNpr(rentalFee)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Refundable Deposit (0% commission)</span>
                        <span>{formatNpr(depositTotal)}</span>
                      </div>
                      <div className="flex justify-between font-bold border-t border-base-300 pt-1 text-sm">
                        <span>Total Due at Checkout</span>
                        <span>{formatNpr(rentalFee + depositTotal)}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <span>Qty</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, listing.availableQuantity)}
                  className="input input-sm input-bordered w-20 tabular-nums"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>

              {isOwner ? (
                <span className="text-xs text-warning font-medium">This is your own listing (REQ-60).</span>
              ) : (
                <button
                  type="button"
                  className={`btn flex-1 gap-2 rounded-full transition-all duration-200 active:scale-[0.97] ${
                    justAdded ? 'btn-success animate-pop' : 'btn-primary'
                  }`}
                  disabled={adding || listing.availableQuantity === 0 || listing.status !== 'approved'}
                  onClick={handleAddToCart}
                >
                  {justAdded ? (
                    <>
                      <Check className="size-4" /> Added to Cart!
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="size-4" />
                      {adding ? 'Adding...' : mode === 'rent' ? 'Add Rental to Cart' : 'Add to Cart'}
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Datasheet Specs */}
          <div className="surface-soft p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm">Verified Datasheet Specs ({comp.name})</h2>
              {comp.datasheetUrl && (
                <a
                  href={comp.datasheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-base-100 shadow-sm hover:bg-primary hover:text-primary-content px-3 py-1 text-xs inline-flex items-center gap-1 transition-colors"
                >
                  Datasheet <ExternalLink className="size-3" />
                </a>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
              <div className="bg-base-100 shadow-sm rounded-2xl p-3">
                <div className="text-base-content/60">Logic Voltage</div>
                <div className="font-semibold">{specs.logicVoltage != null ? `${specs.logicVoltage} V` : 'Passive / N/A'}</div>
              </div>
              <div className="bg-base-100 shadow-sm rounded-2xl p-3">
                <div className="text-base-content/60">Interfaces</div>
                <div className="font-semibold uppercase">{(specs.interfaces || []).join(', ') || '—'}</div>
              </div>
              <div className="bg-base-100 shadow-sm rounded-2xl p-3">
                <div className="text-base-content/60">Est. Current</div>
                <div className="font-semibold">{specs.currentDrawMa != null ? `${specs.currentDrawMa} mA` : '—'}</div>
              </div>
              {specs.defaultI2cAddress && (
                <div className="bg-base-100 shadow-sm rounded-2xl p-3">
                  <div className="text-base-content/60">I2C Addresses</div>
                  <div className="font-mono font-semibold">{(specs.i2cAddresses || [specs.defaultI2cAddress]).join(', ')}</div>
                </div>
              )}
              {comp.boardSpecs && (
                <>
                  <div className="bg-base-100 shadow-sm rounded-2xl p-3">
                    <div className="text-base-content/60">Digital / Analog / PWM</div>
                    <div className="font-semibold">
                      {comp.boardSpecs.digitalPins} / {comp.boardSpecs.analogPins} / {comp.boardSpecs.pwmPins}
                    </div>
                  </div>
                  <div className="bg-base-100 shadow-sm rounded-2xl p-3">
                    <div className="text-base-content/60">5V / 3.3V Limits</div>
                    <div className="font-semibold">
                      {comp.boardSpecs.maxCurrent5vMa} mA / {comp.boardSpecs.maxCurrent3v3Ma} mA
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold">Reviews ({reviews.length})</h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-base-content/65">No reviews yet for this listing.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div key={rev._id} className="rounded-2xl bg-base-200/50 hover:bg-base-100 hover:shadow-md transition-all p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{rev.buyerId?.name || 'Verified Buyer'}</span>
                  <RatingStars rating={rev.rating} />
                </div>
                {rev.comment && <p className="text-sm text-base-content/75">{rev.comment}</p>}
                <div className="text-xs text-base-content/50">{formatDate(rev.createdAt)}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Content-based Recommendations (REQ-13) */}
      {recs.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-bold">Compatible &amp; Related Parts</h2>
            <p className="text-sm text-base-content/70">Recommended based on compatibility, category, and seller ratings.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recs.slice(0, 4).map((r) => (
              <ListingCard key={r._id} listing={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
