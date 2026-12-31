import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ShoppingBag, ShieldCheck, Clock } from 'lucide-react';
import { cartApi, ordersApi, paymentsApi } from '../api';
import { getErrorMessage } from '../api/client';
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
  const { cart, refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [gateway, setGateway] = useState('esewa');
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutGroup, setCheckoutGroup] = useState(null);
  const [paying, setPaying] = useState(false);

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
    setPaying(true);
    try {
      const res = await paymentsApi.initiate({
        checkoutGroupId: checkoutGroup.checkoutGroupId,
        gateway,
      });
      const payload = res.data.data.gatewayPayload;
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
        <div className="alert alert-success text-sm">
          <Clock className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-bold">Orders Reserved — Group {checkoutGroup.checkoutGroupId}</p>
            <p className="text-xs">
              Reservation expires at{' '}
              {new Date(checkoutGroup.reservationExpiresAt).toLocaleTimeString()}. Complete sandbox payment to hold funds in simulated escrow.
            </p>
          </div>
        </div>

        <div className="card bg-base-100 border border-base-300 p-5 space-y-3">
          <h2 className="font-bold text-lg">Homogeneous Orders ({checkoutGroup.orders.length})</h2>
          {checkoutGroup.orders.map((o) => (
            <div key={o._id} className="border border-base-200 rounded-lg p-3 text-sm flex flex-wrap justify-between gap-2">
              <div>
                <div className="font-semibold">
                  {o.orderNumber} <span className="badge badge-outline badge-xs uppercase ml-1">{o.orderType}</span>
                </div>
                <div className="text-xs text-base-content/70">
                  {o.items.length} item(s)
                  {o.rentalStartDate && ` · ${formatDate(o.rentalStartDate)} → ${formatDate(o.rentalEndDate)}`}
                </div>
              </div>
              <div className="text-right">
                <div className="font-semibold">{formatNpr(o.grandTotal)}</div>
                {o.depositTotal > 0 && (
                  <div className="text-xs text-base-content/65">incl. {formatNpr(o.depositTotal)} deposit</div>
                )}
              </div>
            </div>
          ))}

          <div className="border-t border-base-300 pt-3 flex justify-between font-bold text-base">
            <span>Total Payable</span>
            <span className="text-primary">{formatNpr(checkoutGroup.grandTotal)}</span>
          </div>
        </div>

        <div className="card bg-base-100 border border-base-300 p-5 space-y-4">
          <h3 className="font-bold text-base">Select Sandbox Payment Gateway</h3>
          <div className="space-y-2">
            <label className="flex items-start gap-3 border border-base-300 rounded-lg p-3 cursor-pointer">
              <input
                type="radio"
                name="gateway"
                className="radio radio-primary radio-sm mt-1"
                checked={gateway === 'esewa'}
                onChange={() => setGateway('esewa')}
              />
              <div>
                <div className="font-semibold text-sm">eSewa ePay v2 Sandbox (Recommended)</div>
                <div className="text-xs text-base-content/70">
                  Merchant: <code>EPAYTEST</code> · Test ID: <code>9806800001</code> · Password: <code>Nepal@123</code> · MPIN: <code>1122</code> · OTP: <code>123456</code>
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 border border-base-300 rounded-lg p-3 cursor-pointer">
              <input
                type="radio"
                name="gateway"
                className="radio radio-primary radio-sm mt-1"
                checked={gateway === 'khalti'}
                onChange={() => setGateway('khalti')}
              />
              <div>
                <div className="font-semibold text-sm">Khalti ePayment v2 Sandbox (Optional Adapter)</div>
                <div className="text-xs text-base-content/70">
                  Requires <code>KHALTI_SECRET_KEY</code> in server environment.
                </div>
              </div>
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary flex-1" onClick={handlePay} disabled={paying}>
              {paying ? 'Redirecting to gateway...' : `Pay ${formatNpr(checkoutGroup.grandTotal)} with ${gateway === 'esewa' ? 'eSewa' : 'Khalti'}`}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => navigate('/orders')}>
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
      <h1 className="text-2xl font-bold">Shopping Cart</h1>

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
                <div key={item._id} className="card bg-base-100 border border-base-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {getListingImage(listing) && (
                      <img
                        src={getListingImage(listing)}
                        alt={listing.title || ''}
                        className="size-16 rounded-lg object-cover border border-base-300 bg-base-200 shrink-0"
                      />
                    )}
                    <div className="space-y-1 min-w-0">
                    <Link to={`/listings/${listing._id}`} className="font-semibold text-sm hover:text-primary">
                      {listing.title || 'Listing'}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/70">
                      <span className="badge badge-outline badge-xs uppercase">{item.mode}</span>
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
                      className="input input-xs input-bordered w-16 text-center"
                      value={item.quantity}
                      onChange={(e) => handleUpdateQty(item._id, Number(e.target.value))}
                    />
                    <div className="text-right min-w-[100px]">
                      <div className="font-bold text-sm">{formatNpr(item.lineSubtotal)}</div>
                      {item.lineDeposit > 0 && (
                        <div className="text-[11px] text-base-content/65">
                          +{formatNpr(item.lineDeposit)} deposit
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost text-error"
                      onClick={() => handleRemove(item._id)}
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4 card bg-base-100 border border-base-300 p-5 space-y-3">
            <h2 className="font-bold text-base">Order Summary</h2>
            <div className="text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-base-content/70">Sales Subtotal</span>
                <span>{formatNpr(totals.saleSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-base-content/70">Rental Fees</span>
                <span>{formatNpr(totals.rentalSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-base-content/70">Refundable Deposits</span>
                <span>{formatNpr(totals.depositTotal)}</span>
              </div>
              <div className="divider my-1" />
              <div className="flex justify-between font-bold text-base">
                <span>Total</span>
                <span className="text-primary">{formatNpr(totals.grandTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary w-full"
              disabled={checkingOut || items.some((i) => i.unavailable)}
              onClick={handleCheckout}
            >
              {checkingOut ? 'Reserving stock...' : 'Checkout & Reserve Stock'}
            </button>

            <div className="flex items-start gap-2 text-xs text-base-content/65 pt-1">
              <ShieldCheck className="w-4 h-4 text-success shrink-0 mt-0.5" />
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
