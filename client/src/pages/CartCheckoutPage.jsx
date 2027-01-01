import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ShoppingBag, ShieldCheck, Clock, Banknote, MapPin } from 'lucide-react';
import { cartApi, ordersApi, paymentsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import EmptyState from '../components/common/EmptyState';
import { formatDate, formatNpr, getListingImage } from '../utils/format';
import { usePageTitle } from '../hooks/usePageTitle';

function submitHiddenEsewaForm(formUrl, fields) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = formUrl;
  Object.entries(fields).forEach(([k, v]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = k;
    input.value = String(v);
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}

export default function CartCheckoutPage() {
  usePageTitle('Cart & Checkout');
  const { user } = useAuth();
  const { cart, refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [gateway, setGateway] = useState('esewa');
  const [deliveryAddress, setDeliveryAddress] = useState({
    recipientName: user?.name || '',
    phone: user?.phone || '',
    addressLine: '',
    city: 'Kathmandu',
    landmark: '',
    notes: '',
  });
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutGroup, setCheckoutGroup] = useState(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!user) return;
    setDeliveryAddress((prev) => ({
      ...prev,
      recipientName: prev.recipientName || user.name || '',
      phone: prev.phone || user.phone || '',
    }));
  }, [user]);

  const handleRemove = async (itemId) => {
    try {
      await cartApi.removeItem(itemId);
      await refreshCart();
      showToast('Item removed.', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleUpdateQty = async (itemId, qty) => {
    if (qty < 1) return;
    try {
      await cartApi.updateItem(itemId, { quantity: qty });
      await refreshCart();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCheckout = async () => {
    setCheckingOut(true);
    try {
      const res = await ordersApi.checkout();
      setCheckoutGroup(res.data.data);
      await refreshCart();
      showToast('Stock reserved atomically for 15 minutes!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setCheckingOut(false);
    }
  };

  const handlePay = async () => {
    if (!checkoutGroup) return;
    const addr = {
      recipientName: deliveryAddress.recipientName.trim(),
      phone: deliveryAddress.phone.trim(),
      addressLine: deliveryAddress.addressLine.trim(),
      city: deliveryAddress.city.trim(),
      landmark: deliveryAddress.landmark.trim(),
      notes: deliveryAddress.notes.trim(),
    };
    if (
      addr.recipientName.length < 2 ||
      addr.phone.length < 7 ||
      addr.addressLine.length < 4 ||
      addr.city.length < 2
    ) {
      showToast('Please fill in the parcel delivery location details.', 'warning');
      return;
    }

    setPaying(true);
    try {
      const res = await paymentsApi.initiate({
        checkoutGroupId: checkoutGroup.checkoutGroupId,
        gateway,
        deliveryAddress: addr,
      });
      const payload = res.data.data.gatewayPayload;
      if (payload.gateway === 'cod' && payload.confirmed) {
        showToast('Order confirmed with Cash on Delivery!', 'success');
        const createdOrders = res.data.data.orders || [];
        navigate(createdOrders.length === 1 ? `/orders/${createdOrders[0]._id}` : '/orders');
        return;
      }
      if (payload.gateway === 'esewa') {
        submitHiddenEsewaForm(payload.formUrl, payload.fields);
      } else if (payload.gateway === 'khalti' && payload.paymentUrl) {
        window.location.href = payload.paymentUrl;
      }
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
      setPaying(false);
    }
  };

  if (checkoutGroup) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="rounded-2xl bg-success/15 px-5 py-4 flex items-start gap-3 text-sm text-base-content">
          <Clock className="size-5 shrink-0 text-success mt-0.5" />
          <div>
            <p className="font-bold">Orders Reserved — Group {checkoutGroup.checkoutGroupId}</p>
            <p className="text-xs text-base-content/75 mt-0.5">
              Reservation expires at{' '}
              {new Date(checkoutGroup.reservationExpiresAt).toLocaleTimeString()}. Complete sandbox payment to hold funds in simulated escrow.
            </p>
          </div>
        </div>

        <div className="surface-soft p-6 space-y-3">
          <h2 className="font-display font-bold text-lg">Homogeneous Orders ({checkoutGroup.orders.length})</h2>
          {checkoutGroup.orders.map((o) => (
            <div key={o._id} className="bg-base-100 shadow-sm rounded-2xl p-4 text-sm flex flex-wrap justify-between gap-2">
              <div>
                <div className="font-semibold flex items-center gap-2">
                  <span>{o.orderNumber}</span>
                  <span className="rounded-full bg-base-200 px-2 py-0.5 text-[10px] font-mono uppercase">{o.orderType}</span>
                </div>
                <div className="text-xs text-base-content/70 mt-0.5">
                  {o.items.length} item(s)
                  {o.rentalStartDate && ` · ${formatDate(o.rentalStartDate)} → ${formatDate(o.rentalEndDate)}`}
                </div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="font-semibold">{formatNpr(o.grandTotal)}</div>
                {o.depositTotal > 0 && (
                  <div className="text-xs text-base-content/65">incl. {formatNpr(o.depositTotal)} deposit</div>
                )}
              </div>
            </div>
          ))}

          <div className="border-t border-base-300/50 pt-3 flex justify-between font-bold text-base font-mono tabular-nums">
            <span>Total Payable</span>
            <span className="text-primary">{formatNpr(checkoutGroup.grandTotal)}</span>
          </div>
        </div>

        <div className="surface-soft p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="size-4 text-primary shrink-0" />
            <h3 className="font-display font-bold text-base">Parcel Delivery Location</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Recipient Name *</span>
              <input
                type="text"
                required
                className="input input-sm input-bordered w-full bg-base-100 rounded-xl"
                placeholder="Full name"
                value={deliveryAddress.recipientName}
                onChange={(e) => setDeliveryAddress({ ...deliveryAddress, recipientName: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Contact Phone *</span>
              <input
                type="tel"
                required
                className="input input-sm input-bordered w-full bg-base-100 rounded-xl"
                placeholder="98XXXXXXXX"
                value={deliveryAddress.phone}
                onChange={(e) => setDeliveryAddress({ ...deliveryAddress, phone: e.target.value })}
              />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold">Delivery Place / Street Address *</span>
              <input
                type="text"
                required
                className="input input-sm input-bordered w-full bg-base-100 rounded-xl"
                placeholder="e.g. Pulchowk Campus Main Gate, Room 204, or Street Name"
                value={deliveryAddress.addressLine}
                onChange={(e) => setDeliveryAddress({ ...deliveryAddress, addressLine: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">City *</span>
              <input
                type="text"
                required
                className="input input-sm input-bordered w-full bg-base-100 rounded-xl"
                placeholder="e.g. Kathmandu, Lalitpur, Bhaktapur, Pokhara"
                value={deliveryAddress.city}
                onChange={(e) => setDeliveryAddress({ ...deliveryAddress, city: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Nearby Landmark</span>
              <input
                type="text"
                className="input input-sm input-bordered w-full bg-base-100 rounded-xl"
                placeholder="e.g. Opposite Central Library"
                value={deliveryAddress.landmark}
                onChange={(e) => setDeliveryAddress({ ...deliveryAddress, landmark: e.target.value })}
              />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold">Delivery Note</span>
              <input
                type="text"
                className="input input-sm input-bordered w-full bg-base-100 rounded-xl"
                placeholder="e.g. Call 10 mins before arrival"
                value={deliveryAddress.notes}
                onChange={(e) => setDeliveryAddress({ ...deliveryAddress, notes: e.target.value })}
              />
            </label>
          </div>
        </div>

        <div className="surface-soft p-6 space-y-4">
          <h3 className="font-display font-bold text-base">Select Payment Method</h3>
          <div className="space-y-3">
            <label
              className={`flex items-center gap-3.5 bg-base-100 rounded-2xl p-4 cursor-pointer transition-all ${
                gateway === 'esewa' ? 'ring-2 ring-primary shadow-md' : 'shadow-sm hover:shadow-md'
              }`}
            >
              <input
                type="radio"
                name="gateway"
                className="radio radio-primary radio-sm shrink-0"
                checked={gateway === 'esewa'}
                onChange={() => setGateway('esewa')}
              />
              <div className="bg-white rounded-xl px-2.5 py-1.5 shadow-sm shrink-0 flex items-center justify-center">
                <img src="/images/logos/esewa.webp" alt="eSewa" className="h-6 w-auto object-contain" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm">eSewa</div>
                <div className="text-xs text-base-content/65">Digital wallet payment</div>
              </div>
            </label>

            <label
              className={`flex items-center gap-3.5 bg-base-100 rounded-2xl p-4 cursor-pointer transition-all ${
                gateway === 'khalti' ? 'ring-2 ring-primary shadow-md' : 'shadow-sm hover:shadow-md'
              }`}
            >
              <input
                type="radio"
                name="gateway"
                className="radio radio-primary radio-sm shrink-0"
                checked={gateway === 'khalti'}
                onChange={() => setGateway('khalti')}
              />
              <div className="bg-white rounded-xl px-2.5 py-1.5 shadow-sm shrink-0 flex items-center justify-center">
                <img src="/images/logos/khalti.jpg" alt="Khalti" className="h-6 w-auto object-contain" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm">Khalti</div>
                <div className="text-xs text-base-content/65">Digital wallet payment</div>
              </div>
            </label>

            <label
              className={`flex items-center gap-3.5 bg-base-100 rounded-2xl p-4 cursor-pointer transition-all ${
                gateway === 'cod' ? 'ring-2 ring-primary shadow-md' : 'shadow-sm hover:shadow-md'
              }`}
            >
              <input
                type="radio"
                name="gateway"
                className="radio radio-primary radio-sm shrink-0"
                checked={gateway === 'cod'}
                onChange={() => setGateway('cod')}
              />
              <div className="bg-success/15 text-success rounded-xl px-2.5 py-2 shrink-0 flex items-center justify-center">
                <Banknote className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm">Cash on Delivery</div>
                <div className="text-xs text-base-content/65">Pay in cash when your parcel arrives</div>
              </div>
            </label>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button type="button" className="btn-arch-solid flex-1 justify-center !py-3" onClick={handlePay} disabled={paying}>
              {paying
                ? gateway === 'cod'
                  ? 'Confirming order...'
                  : 'Redirecting to gateway...'
                : gateway === 'cod'
                  ? `Confirm Cash on Delivery (${formatNpr(checkoutGroup.grandTotal)})`
                  : `Pay ${formatNpr(checkoutGroup.grandTotal)} with ${gateway === 'esewa' ? 'eSewa' : 'Khalti'}`}
            </button>
            <button type="button" className="btn-arch !py-3" onClick={() => navigate('/orders')}>
              Pay Later (Orders)
            </button>
          </div>
        </div>
      </div>
    );
  }

  const items = cart.items || [];
  const totals = cart.totals || { saleSubtotal: 0, rentalSubtotal: 0, depositTotal: 0, grandTotal: 0 };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <h1 className="font-display text-3xl font-medium tracking-tight">Shopping Cart</h1>

      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Browse the marketplace or assemble a kit in the Kit Builder."
          action={
            <div className="flex gap-2 justify-center">
              <Link to="/catalog" className="btn btn-primary btn-sm">Browse Marketplace</Link>
              <Link to="/kit-builder" className="btn btn-outline btn-sm">Kit Builder</Link>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-3">
            {items.map((item) => {
              const listing = item.listingId || {};
              return (
                <div
                  key={item._id}
                  className="rounded-2xl bg-base-200/50 hover:bg-base-100 hover:shadow-md transition-all p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {getListingImage(listing) && (
                      <img
                        src={getListingImage(listing)}
                        alt={listing.title || ''}
                        className="size-16 rounded-xl object-cover shadow-sm bg-base-200 shrink-0"
                      />
                    )}
                    <div className="space-y-1 min-w-0">
                    <Link to={`/listings/${listing._id}`} className="font-semibold text-sm hover:text-primary transition-colors">
                      {listing.title || 'Listing'}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/70">
                      <span className="rounded-full bg-base-100 px-2.5 py-0.5 font-mono text-[10px] uppercase shadow-sm">{item.mode}</span>
                      <span>Seller: {listing.sellerId?.name}</span>
                      {item.mode === 'rent' && (
                        <span>
                          {formatDate(item.rentalStartDate)} → {formatDate(item.rentalEndDate)} ({item.rentalDays}d)
                        </span>
                      )}
                    </div>
                    {item.unavailable && (
                      <div className="text-xs text-error font-medium">{item.unavailableReason}</div>
                    )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      className="input input-xs input-bordered rounded-full w-16 text-center bg-base-100"
                      value={item.quantity}
                      onChange={(e) => handleUpdateQty(item._id, Number(e.target.value))}
                    />
                    <div className="text-right min-w-[100px] font-mono tabular-nums">
                      <div className="font-bold text-sm">{formatNpr(item.lineSubtotal)}</div>
                      {item.lineDeposit > 0 && (
                        <div className="text-[11px] text-base-content/65">
                          +{formatNpr(item.lineDeposit)} deposit
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-xs btn-circle btn-ghost text-error hover:bg-error/10"
                      onClick={() => handleRemove(item._id)}
                      aria-label="Remove item"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4 surface-soft p-6 space-y-4">
            <h2 className="font-display font-bold text-base">Order Summary</h2>
            <div className="text-sm space-y-2 tabular-nums">
              <div className="flex justify-between">
                <span className="text-base-content/70">Sales Subtotal</span>
                <span className="font-mono">{formatNpr(totals.saleSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-base-content/70">Rental Fees</span>
                <span className="font-mono">{formatNpr(totals.rentalSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-base-content/70">Refundable Deposits</span>
                <span className="font-mono">{formatNpr(totals.depositTotal)}</span>
              </div>
              <div className="divider my-1 opacity-50" />
              <div className="flex justify-between font-bold text-base">
                <span>Total</span>
                <span className="text-primary font-mono">{formatNpr(totals.grandTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-arch-solid w-full justify-center !py-3"
              disabled={checkingOut || items.some((i) => i.unavailable)}
              onClick={handleCheckout}
            >
              {checkingOut ? 'Reserving stock...' : 'Checkout & Reserve Stock'}
            </button>

            <div className="flex items-start gap-2 text-xs text-base-content/65 pt-1">
              <ShieldCheck className="size-4 text-success shrink-0 mt-0.5" />
              <span>
                Mixed carts split automatically into separate sale &amp; rental orders per seller. Stock is held for 15 minutes during payment.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
