import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Star,
  MapPin,
  Banknote,
  Truck,
  Phone,
  Clock,
  CalendarPlus,
  ShoppingBag,
  RotateCcw,
} from 'lucide-react';
import { disputesApi, ordersApi, paymentsApi, rentalsApi, reviewsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ImageUploader from '../components/common/ImageUploader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { formatDate, formatNpr, statusBadgeMeta } from '../utils/format';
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

export default function OrderDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Action states
  const [rejectReason, setRejectReason] = useState('');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState([]);
  const [disputeForm, setDisputeForm] = useState({ reason: 'faulty', description: '', photos: [] });
  const [showDispute, setShowDispute] = useState(false);
  const [reviewForm, setReviewForm] = useState({ itemId: null, rating: 5, comment: '' });
  const [dispatchForm, setDispatchForm] = useState({
    carrierName: '',
    riderPhone: '',
    estimatedDelivery: '',
    trackingNote: '',
  });
  const [rentalActionTab, setRentalActionTab] = useState({});
  const [returnDetails, setReturnDetails] = useState({
    returnMethod: 'in_person',
    returnCarrier: '',
    returnTrackingNote: '',
  });
  const [extendForm, setExtendForm] = useState({ newDueDate: '', paymentMethod: 'cod' });
  const [buyoutPaymentMethod, setBuyoutPaymentMethod] = useState('cod');
  const [showCodForm, setShowCodForm] = useState(false);
  const [codAddress, setCodAddress] = useState({
    recipientName: '',
    phone: '',
    addressLine: '',
    city: 'Kathmandu',
    landmark: '',
    notes: '',
  });

  usePageTitle(data?.order?.orderNumber ? `Order ${data.order.orderNumber}` : 'Order Detail');

  const loadOrder = useCallback(async () => {
    try {
      const res = await ordersApi.get(id);
      setData(res.data.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  if (loading) return <LoadingSpinner label="Loading order details..." />;
  if (!data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <p className="text-lg font-bold mb-3">Order not found.</p>
        <Link to="/orders" className="btn btn-primary btn-sm">Back to Orders</Link>
      </div>
    );
  }

  const { order, rentals = [], dispute, reviews = [] } = data;
  const isBuyer = user && String(user._id) === String(order.buyerId?._id);
  const isSeller = user && String(user._id) === String(order.sellerId?._id);
  const meta = statusBadgeMeta(order.status);

  const runAction = async (fn, msg) => {
    try {
      await fn();
      showToast(msg, 'success');
      setNotes('');
      setPhotos([]);
      await loadOrder();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handlePayAgain = async () => {
    try {
      const res = await paymentsApi.initiate({ checkoutGroupId: order.checkoutGroupId, gateway: 'esewa' });
      submitHiddenEsewaForm(res.data.data.gatewayPayload.formUrl, res.data.data.gatewayPayload.fields);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleConfirmCod = async (addressPayload) => {
    const addr = {
      recipientName: (addressPayload.recipientName || '').trim(),
      phone: (addressPayload.phone || '').trim(),
      addressLine: (addressPayload.addressLine || '').trim(),
      city: (addressPayload.city || '').trim(),
      landmark: (addressPayload.landmark || '').trim(),
      notes: (addressPayload.notes || '').trim(),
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
    await runAction(
      () =>
        paymentsApi.initiate({
          checkoutGroupId: order.checkoutGroupId,
          gateway: 'cod',
          deliveryAddress: addr,
        }),
      'Order confirmed with Cash on Delivery!'
    );
    setShowCodForm(false);
  };

  const handleSubmitDispute = async (e) => {
    e.preventDefault();
    await runAction(
      () =>
        disputesApi.create({
          orderId: order._id,
          reason: disputeForm.reason,
          description: disputeForm.description,
          evidencePhotos: disputeForm.photos,
        }),
      'Dispute opened. Settlement has been frozen.'
    );
    setShowDispute(false);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    await runAction(
      () =>
        reviewsApi.create({
          orderId: order._id,
          orderItemId: reviewForm.itemId,
          rating: Number(reviewForm.rating),
          comment: reviewForm.comment,
        }),
      'Review submitted! Thank you.'
    );
    setReviewForm({ itemId: null, rating: 5, comment: '' });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <Link to="/orders" className="btn btn-ghost btn-sm rounded-full gap-1 -ml-2 tactile">
        <ArrowLeft className="size-4" /> Back to Orders
      </Link>

      <div className="rounded-3xl bg-base-100 shadow-md p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight">{order.orderNumber}</h1>
              <span className={`badge ${meta.cls}`}>{meta.label}</span>
              <span className="badge badge-outline uppercase text-xs">{order.orderType}</span>
              {order.paymentMethod && (
                <span className="badge badge-ghost text-xs">
                  {order.paymentMethod === 'cod'
                    ? 'Cash on Delivery'
                    : order.paymentMethod === 'esewa'
                      ? 'eSewa'
                      : 'Khalti'}
                </span>
              )}
            </div>
            <p className="text-xs text-base-content/65 mt-1">
              Group: <code className="font-mono">{order.checkoutGroupId}</code> · Placed {formatDate(order.createdAt)}
            </p>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold text-primary">{formatNpr(order.grandTotal)}</div>
            <div className="text-xs text-base-content/65 capitalize">
              {order.paymentMethod === 'cod' && order.status === 'paid_held'
                ? 'Payment: Cash on Delivery (Pay on handover)'
                : `Escrow: ${order.settlementStatus}`}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-sm bg-base-200 rounded-lg p-3">
          <div>
            <span className="text-xs text-base-content/60 block">Buyer / Renter</span>
            <strong>{order.buyerId?.name}</strong> ({order.buyerId?.phone})
          </div>
          <div>
            <span className="text-xs text-base-content/60 block">Seller / Lender</span>
            <strong>{order.sellerId?.name}</strong> ({order.sellerId?.phone})
          </div>
        </div>

        {order.deliveryAddress?.addressLine && (
          <div className="rounded-2xl bg-base-200/70 p-4 space-y-1 text-sm">
            <div className="flex items-center gap-1.5 font-semibold text-xs uppercase tracking-wider text-primary">
              <MapPin className="size-3.5" /> Parcel Delivery Location
            </div>
            <div className="font-medium">
              {order.deliveryAddress.recipientName}
              {order.deliveryAddress.phone ? ` · ${order.deliveryAddress.phone}` : ''}
            </div>
            <div className="text-base-content/80">
              {order.deliveryAddress.addressLine}
              {order.deliveryAddress.city ? `, ${order.deliveryAddress.city}` : ''}
            </div>
            {order.deliveryAddress.landmark && (
              <div className="text-xs text-base-content/65">
                Landmark: {order.deliveryAddress.landmark}
              </div>
            )}
            {order.deliveryAddress.notes && (
              <div className="text-xs text-base-content/65">
                Note: {order.deliveryAddress.notes}
              </div>
            )}
          </div>
        )}

        {/* Live Delivery Progress Stepper */}
        {(() => {
          const isException = ['cancelled', 'refunded', 'disputed'].includes(order.status);
          const steps =
            order.orderType === 'rental'
              ? [
                  { key: 'pending_payment', label: 'Placed' },
                  { key: 'paid_held', label: 'Confirmed' },
                  { key: 'accepted', label: 'Accepted' },
                  { key: 'out_for_delivery', label: 'Out for Delivery' },
                  { key: 'rented', label: 'Active Rental' },
                  { key: 'returned', label: 'Returned' },
                  { key: 'completed', label: 'Completed' },
                ]
              : [
                  { key: 'pending_payment', label: 'Placed' },
                  { key: 'paid_held', label: 'Confirmed' },
                  { key: 'accepted', label: 'Accepted' },
                  { key: 'out_for_delivery', label: 'Out for Delivery' },
                  { key: 'handed_over', label: 'Delivered' },
                  { key: 'completed', label: 'Completed' },
                ];
          const activeIndex = steps.findIndex((s) => s.key === order.status);
          return (
            <div className="space-y-3 pt-2">
              <div className="text-xs font-mono uppercase tracking-wider text-base-content/60">
                Delivery Progress
              </div>
              {isException ? (
                <div className="rounded-2xl bg-error/10 text-error px-4 py-3 text-xs font-medium flex items-center gap-2">
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>This order is currently marked <strong>{meta.label}</strong>. See timeline below for details.</span>
                </div>
              ) : (
                <div className="overflow-x-auto pb-1">
                  <ol className="flex items-center gap-2 min-w-max">
                    {steps.map((step, idx) => {
                      const done = activeIndex > idx || order.status === 'completed';
                      const current = activeIndex === idx && order.status !== 'completed';
                      return (
                        <li key={step.key} className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                              current
                                ? 'bg-primary text-primary-content shadow-sm'
                                : done
                                  ? 'bg-success/15 text-success'
                                  : 'bg-base-200/70 text-base-content/50'
                            }`}
                          >
                            {current && step.key === 'out_for_delivery' && (
                              <span className="relative flex size-2" aria-hidden="true">
                                <span className="animate-led-ring absolute inline-flex h-full w-full rounded-full bg-primary-content" />
                                <span className="relative inline-flex rounded-full size-2 bg-primary-content" />
                              </span>
                            )}
                            {done && <CheckCircle2 className="size-3.5" />}
                            <span>{step.label}</span>
                          </span>
                          {idx < steps.length - 1 && (
                            <span className={`w-4 h-0.5 rounded-full ${done ? 'bg-success/60' : 'bg-base-300'}`} aria-hidden="true" />
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </div>
          );
        })()}

        {/* Active Out-for-Delivery / Dispatch Tracking Card */}
        {(order.status === 'out_for_delivery' || order.deliveryTracking?.dispatchedAt) && (
          <div
            className={`rounded-2xl p-4 space-y-2 text-sm ${
              order.status === 'out_for_delivery'
                ? 'bg-primary/10 ring-1 ring-primary/30'
                : 'bg-base-200/60'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-primary">
                {order.status === 'out_for_delivery' && (
                  <span className="relative flex size-2.5" aria-hidden="true">
                    <span className="animate-led-ring absolute inline-flex h-full w-full rounded-full bg-primary" />
                    <span className="relative inline-flex rounded-full size-2.5 bg-primary" />
                  </span>
                )}
                <Truck className="size-4" />
                <span>
                  {order.status === 'out_for_delivery'
                    ? 'Parcel is Out for Delivery!'
                    : 'Dispatch Information'}
                </span>
              </div>
              {order.deliveryTracking?.dispatchedAt && (
                <span className="text-xs font-mono text-base-content/65">
                  Dispatched {new Date(order.deliveryTracking.dispatchedAt).toLocaleString()}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-base-content/80">
              {order.deliveryTracking?.carrierName && (
                <span>
                  <strong>Courier:</strong> {order.deliveryTracking.carrierName}
                </span>
              )}
              {order.deliveryTracking?.riderPhone && (
                <a
                  href={`tel:${order.deliveryTracking.riderPhone}`}
                  className="inline-flex items-center gap-1 link link-primary"
                >
                  <Phone className="size-3" /> {order.deliveryTracking.riderPhone}
                </a>
              )}
              {order.deliveryTracking?.estimatedDelivery && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3" />
                  <strong>ETA:</strong> {order.deliveryTracking.estimatedDelivery}
                </span>
              )}
            </div>
            {order.deliveryTracking?.trackingNote && (
              <p className="text-xs text-base-content/75">
                <strong>Note:</strong> {order.deliveryTracking.trackingNote}
              </p>
            )}
          </div>
        )}

        {/* Items */}
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Component</th>
                <th>Qty</th>
                <th>Fee Subtotal</th>
                <th>Deposit</th>
                {order.status === 'completed' && isBuyer && <th>Review</th>}
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => {
                const reviewed = reviews.some((r) => String(r.orderItemId) === String(item._id));
                return (
                  <tr key={item._id}>
                    <td>
                      <Link to={`/listings/${item.listingId}`} className="link link-hover font-medium">
                        {item.titleSnapshot}
                      </Link>
                    </td>
                    <td>{item.quantity}</td>
                    <td>{formatNpr(item.lineSubtotal)}</td>
                    <td>{formatNpr(item.lineDeposit)}</td>
                    {order.status === 'completed' && isBuyer && (
                      <td>
                        {reviewed ? (
                          <span className="badge badge-success badge-xs">Reviewed</span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-xs btn-outline gap-1"
                            onClick={() => setReviewForm({ itemId: item._id, rating: 5, comment: '' })}
                          >
                            <Star className="w-3 h-3" /> Rate
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Ledger summary */}
        <div className="text-xs bg-base-200 rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div><span className="text-base-content/60 block">Fee Subtotal</span><strong>{formatNpr(order.subtotal)}</strong></div>
          <div><span className="text-base-content/60 block">Commission ({order.commissionRateSnapshot}%)</span><strong>{formatNpr(order.commissionAmount)}</strong></div>
          <div><span className="text-base-content/60 block">Seller Payable</span><strong>{formatNpr(order.sellerPayable)}</strong></div>
          <div><span className="text-base-content/60 block">Refund Recorded</span><strong>{formatNpr(order.refundAmount)}</strong></div>
        </div>
      </div>

      {/* Review form */}
      {reviewForm.itemId && (
        <form onSubmit={handleSubmitReview} className="surface-soft p-6 space-y-4">
          <h3 className="font-display font-semibold text-base">Submit Item Review (REQ-40)</h3>
          <div className="flex items-center gap-3">
            <label className="text-sm">Rating:</label>
            <select
              className="select select-sm select-bordered bg-base-100 rounded-xl"
              value={reviewForm.rating}
              onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} Star{n > 1 ? 's' : ''}</option>
              ))}
            </select>
          </div>
          <textarea
            className="textarea textarea-bordered w-full text-sm bg-base-100 rounded-2xl"
            placeholder="Share condition and experience..."
            value={reviewForm.comment}
            onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
          />
          <div className="flex gap-2">
            <button type="submit" className="btn-arch-solid !py-2">Submit Review</button>
            <button type="button" className="btn btn-ghost btn-sm rounded-full" onClick={() => setReviewForm({ itemId: null, rating: 5, comment: '' })}>Cancel</button>
          </div>
        </form>
      )}

      {/* Action Panels */}
      {order.status === 'pending_payment' && isBuyer && (
        <div className="surface-soft p-5 space-y-4">
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-arch-solid !py-2" onClick={handlePayAgain}>
              Pay with eSewa
            </button>
            <button
              type="button"
              className="btn-arch !py-2"
              onClick={() => {
                if (order.deliveryAddress?.addressLine) {
                  handleConfirmCod(order.deliveryAddress);
                } else {
                  setCodAddress((prev) => ({
                    ...prev,
                    recipientName: prev.recipientName || user?.name || '',
                    phone: prev.phone || user?.phone || '',
                  }));
                  setShowCodForm((v) => !v);
                }
              }}
            >
              <Banknote className="size-4 text-success" />
              Cash on Delivery
            </button>
            <button
              type="button"
              className="btn btn-outline btn-error btn-sm rounded-full"
              onClick={() => runAction(() => ordersApi.cancel(order._id), 'Order cancelled & stock released.')}
            >
              Cancel Reservation
            </button>
          </div>

          {showCodForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirmCod(codAddress);
              }}
              className="rounded-2xl bg-base-100 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <MapPin className="size-4 text-primary" /> Parcel Delivery Location
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  className="input input-sm input-bordered w-full rounded-xl"
                  placeholder="Recipient name *"
                  value={codAddress.recipientName}
                  onChange={(e) => setCodAddress({ ...codAddress, recipientName: e.target.value })}
                />
                <input
                  type="tel"
                  required
                  className="input input-sm input-bordered w-full rounded-xl"
                  placeholder="Contact phone *"
                  value={codAddress.phone}
                  onChange={(e) => setCodAddress({ ...codAddress, phone: e.target.value })}
                />
                <input
                  type="text"
                  required
                  className="input input-sm input-bordered w-full rounded-xl sm:col-span-2"
                  placeholder="Delivery place / street address *"
                  value={codAddress.addressLine}
                  onChange={(e) => setCodAddress({ ...codAddress, addressLine: e.target.value })}
                />
                <input
                  type="text"
                  required
                  className="input input-sm input-bordered w-full rounded-xl"
                  placeholder="City *"
                  value={codAddress.city}
                  onChange={(e) => setCodAddress({ ...codAddress, city: e.target.value })}
                />
                <input
                  type="text"
                  className="input input-sm input-bordered w-full rounded-xl"
                  placeholder="Nearby landmark (optional)"
                  value={codAddress.landmark}
                  onChange={(e) => setCodAddress({ ...codAddress, landmark: e.target.value })}
                />
                <input
                  type="text"
                  className="input input-sm input-bordered w-full rounded-xl sm:col-span-2"
                  placeholder="Delivery note (optional)"
                  value={codAddress.notes}
                  onChange={(e) => setCodAddress({ ...codAddress, notes: e.target.value })}
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-arch-solid !py-2">
                  Confirm Cash on Delivery
                </button>
                <button type="button" className="btn btn-ghost btn-sm rounded-full" onClick={() => setShowCodForm(false)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {order.status === 'paid_held' && isSeller && (
        <div className="surface-soft p-6 space-y-4">
          <h2 className="font-display font-semibold text-base">Seller Action Required (48h SLA)</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-arch-solid !py-2"
              onClick={() => runAction(() => ordersApi.accept(order._id), 'Order accepted! Coordinate handover.')}
            >
              Accept Order
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-3 border-t border-base-300/40">
            <input
              type="text"
              className="input input-sm input-bordered bg-base-100 rounded-xl flex-1 min-w-[200px]"
              placeholder="Reason if rejecting (triggers full simulated refund)..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-error btn-outline btn-sm rounded-full tactile"
              disabled={rejectReason.trim().length < 3}
              onClick={() => runAction(() => ordersApi.reject(order._id, rejectReason), 'Order rejected & refunded.')}
            >
              Reject &amp; Refund
            </button>
          </div>
        </div>
      )}

      {order.status === 'accepted' && isSeller && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await runAction(
                () => ordersApi.markOutForDelivery(order._id, dispatchForm),
                'Order marked Out for Delivery! Buyer notified.'
              );
              setDispatchForm({ carrierName: '', riderPhone: '', estimatedDelivery: '', trackingNote: '' });
            }}
            className="surface-soft p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Truck className="size-5 text-primary" />
              <h2 className="font-display font-semibold text-base">Mark Out for Delivery</h2>
            </div>
            <p className="text-xs text-base-content/70">
              Notify the buyer that their parcel is on the way and share courier or pickup details.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold">Courier / Delivery Person</span>
                <input
                  type="text"
                  className="input input-sm input-bordered bg-base-100 rounded-xl w-full"
                  placeholder="e.g. Pathao Parcel / Self Delivery"
                  value={dispatchForm.carrierName}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, carrierName: e.target.value })}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold">Rider / Contact Phone</span>
                <input
                  type="tel"
                  className="input input-sm input-bordered bg-base-100 rounded-xl w-full"
                  placeholder="98XXXXXXXX"
                  value={dispatchForm.riderPhone}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, riderPhone: e.target.value })}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold">Estimated Arrival (ETA)</span>
                <input
                  type="text"
                  className="input input-sm input-bordered bg-base-100 rounded-xl w-full"
                  placeholder="e.g. Today 4:00 PM"
                  value={dispatchForm.estimatedDelivery}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, estimatedDelivery: e.target.value })}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold">Dispatch Note</span>
                <input
                  type="text"
                  className="input input-sm input-bordered bg-base-100 rounded-xl w-full"
                  placeholder="e.g. Anti-static packed, call on arrival"
                  value={dispatchForm.trackingNote}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, trackingNote: e.target.value })}
                />
              </label>
            </div>
            <button type="submit" className="btn-arch-solid !py-2.5 !px-6">
              <Truck className="size-4" /> Mark Out for Delivery
            </button>
          </form>

          <details className="surface-soft p-5">
            <summary className="text-xs font-semibold text-base-content/75 cursor-pointer">
              Or Record Direct In-Person Handover (skip delivery dispatch)
            </summary>
            <div className="pt-4 space-y-3">
              <textarea
                className="textarea textarea-bordered bg-base-100 rounded-2xl w-full text-sm"
                placeholder="Describe tested condition at handover..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <ImageUploader photos={photos} onChange={setPhotos} label="Handover Photos" />
              <button
                type="button"
                className="btn-arch !py-2"
                onClick={() => runAction(() => ordersApi.handover(order._id, { notes, photos }), 'Handover recorded!')}
              >
                Confirm Direct Handover
              </button>
            </div>
          </details>
        </div>
      )}

      {order.status === 'out_for_delivery' && isSeller && (
        <div className="surface-soft p-6 space-y-4">
          <h2 className="font-display font-semibold text-base">Confirm Parcel Delivered / Handover</h2>
          <p className="text-xs text-base-content/70">
            Once the buyer receives the parcel{order.paymentMethod === 'cod' ? ' and pays Cash on Delivery' : ''}, record delivery notes and optional photos.
          </p>
          <textarea
            className="textarea textarea-bordered bg-base-100 rounded-2xl w-full text-sm"
            placeholder="Describe tested condition / delivery note..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <ImageUploader photos={photos} onChange={setPhotos} label="Delivery / Handover Photos" />
          <button
            type="button"
            className="btn-arch-solid !py-2.5 !px-6"
            onClick={() => runAction(() => ordersApi.handover(order._id, { notes, photos }), 'Delivery confirmed!')}
          >
            Confirm Parcel Delivered
          </button>
        </div>
      )}

      {order.status === 'handed_over' && isBuyer && (
        <div className="surface-soft p-6 space-y-4">
          <h2 className="font-display font-semibold text-base flex items-center gap-2">
            <CheckCircle2 className="size-5 text-success" /> Confirm Receipt
          </h2>
          <p className="text-xs text-base-content/70">
            Auto-confirms on {formatDate(order.handover?.autoConfirmAt)} if no dispute is raised (REQ-62).
          </p>
          <button
            type="button"
            className="btn btn-success btn-sm rounded-full tactile"
            onClick={() => runAction(() => ordersApi.confirmReceipt(order._id), 'Receipt confirmed & order completed!')}
          >
            Confirm Item Received OK
          </button>
        </div>
      )}

      {/* Rentals Return / Extension / Buyout / Inspection Hub */}
      {rentals.map((r) => {
        const listingInfo = typeof r.listingId === 'object' && r.listingId ? r.listingId : null;
        const canBuyout =
          Boolean(listingInfo) &&
          (listingInfo.listingType === 'both' || listingInfo.listingType === 'sale') &&
          Number(listingInfo.salePrice) > 0;
        const activeRentalTab = rentalActionTab[r._id] || 'return';

        const dueUtc = new Date(r.dueDate);
        const todayUtc = new Date();
        todayUtc.setUTCHours(0, 0, 0, 0);
        const dueDayUtc = new Date(dueUtc);
        dueDayUtc.setUTCHours(0, 0, 0, 0);
        const daysRemaining = Math.round((dueDayUtc - todayUtc) / 86400000);

        const nextDayIso = new Date(dueDayUtc.getTime() + 86400000).toISOString().slice(0, 10);
        const addDaysIso = (days) =>
          new Date(dueDayUtc.getTime() + days * 86400000).toISOString().slice(0, 10);

        const selectedExtendDate = extendForm.newDueDate;
        let extendDays = 0;
        let extendFee = 0;
        if (selectedExtendDate) {
          const extDay = new Date(`${selectedExtendDate}T00:00:00.000Z`);
          if (!Number.isNaN(extDay.getTime()) && extDay > dueDayUtc) {
            extendDays = Math.round((extDay - dueDayUtc) / 86400000);
            extendFee = extendDays * Number(r.dailyRate || 0) * Number(r.quantity || 1);
          }
        }

        const salePriceTotal = canBuyout ? Number(listingInfo.salePrice) * Number(r.quantity || 1) : 0;
        const depositApplied = Math.min(Number(r.depositAmount || 0), salePriceTotal);
        const balanceDue = Math.max(0, salePriceTotal - Number(r.depositAmount || 0));
        const depositRefund = Math.max(0, Number(r.depositAmount || 0) - salePriceTotal);

        return (
          <div key={r._id} className="surface-soft p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="font-display font-semibold text-sm">
                  Rental Record{listingInfo?.title ? ` — ${listingInfo.title}` : ''} ({formatDate(r.startDate)} → {formatDate(r.dueDate)})
                </h3>
                {r.status === 'active' && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      daysRemaining < 0
                        ? 'bg-error/15 text-error'
                        : daysRemaining === 0
                          ? 'bg-warning/20 text-warning-content'
                          : daysRemaining <= 2
                            ? 'bg-warning/15 text-warning'
                            : 'bg-success/15 text-success'
                    }`}
                  >
                    <Clock className="size-3" />
                    {daysRemaining < 0
                      ? `Overdue by ${Math.abs(daysRemaining)} day(s) — 1.5× daily late fee applies`
                      : daysRemaining === 0
                        ? 'Due today!'
                        : `Due in ${daysRemaining} day(s)`}
                  </span>
                )}
              </div>
              <span className={`badge ${statusBadgeMeta(r.status).cls} badge-sm rounded-full`}>
                {statusBadgeMeta(r.status).label}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-2xl bg-base-100 shadow-sm p-3"><span className="text-base-content/60 block">Deposit Held</span><strong className="font-mono">{formatNpr(r.depositAmount)}</strong></div>
              <div className="rounded-2xl bg-base-100 shadow-sm p-3"><span className="text-base-content/60 block">Late Fee</span><strong className="font-mono">{formatNpr(r.lateFeeAmount)}</strong></div>
              <div className="rounded-2xl bg-base-100 shadow-sm p-3"><span className="text-base-content/60 block">Deduction</span><strong className="font-mono">{formatNpr(r.deductionAmount)}</strong></div>
              <div className="rounded-2xl bg-base-100 shadow-sm p-3"><span className="text-base-content/60 block">Deposit Refunded</span><strong className="font-mono">{formatNpr(r.depositRefundedAmount)}</strong></div>
            </div>

            {/* Buyout completed banner */}
            {r.status === 'bought_out' && r.buyout?.convertedAt && (
              <div className="rounded-2xl bg-success/15 p-4 text-xs space-y-1">
                <div className="font-semibold text-success flex items-center gap-1.5">
                  <ShoppingBag className="size-3.5" /> Purchased Permanently (Rent-to-Own)
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono">
                  <span>Sale Price: <strong>{formatNpr(r.buyout.salePriceTotal)}</strong></span>
                  <span>Deposit Applied: <strong>{formatNpr(r.buyout.depositApplied)}</strong></span>
                  <span>Balance Due: <strong>{formatNpr(r.buyout.balanceDue)}</strong></span>
                  {r.buyout.depositRefund > 0 && (
                    <span>Deposit Refund: <strong>{formatNpr(r.buyout.depositRefund)}</strong></span>
                  )}
                </div>
              </div>
            )}

            {/* Extension History */}
            {r.extensions?.length > 0 && (
              <div className="rounded-2xl bg-base-100/75 p-3 text-xs space-y-1">
                <div className="font-semibold text-base-content/75">Extensions ({r.extensions.length})</div>
                {r.extensions.map((ext, i) => (
                  <div key={i} className="font-mono text-[11px] text-base-content/70">
                    +{ext.extraDays}d ({formatDate(ext.previousDueDate)} → {formatDate(ext.newDueDate)}) · {formatNpr(ext.additionalFee)} ({ext.paymentMethod?.toUpperCase()})
                  </div>
                ))}
              </div>
            )}

            {/* Borrower 3-Action Hub while Active */}
            {r.status === 'active' && isBuyer && (
              <div className="space-y-4 pt-2 border-t border-base-300/40">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setRentalActionTab((prev) => ({ ...prev, [r._id]: 'return' }))}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 transition-all tactile cursor-pointer ${
                      activeRentalTab === 'return'
                        ? 'bg-primary text-primary-content shadow-sm'
                        : 'bg-base-100 text-base-content/75 hover:bg-base-200'
                    }`}
                  >
                    <RotateCcw className="size-3.5" /> Return Product
                  </button>
                  <button
                    type="button"
                    onClick={() => setRentalActionTab((prev) => ({ ...prev, [r._id]: 'extend' }))}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 transition-all tactile cursor-pointer ${
                      activeRentalTab === 'extend'
                        ? 'bg-primary text-primary-content shadow-sm'
                        : 'bg-base-100 text-base-content/75 hover:bg-base-200'
                    }`}
                  >
                    <CalendarPlus className="size-3.5" /> Extend Rental
                  </button>
                  {canBuyout && (
                    <button
                      type="button"
                      onClick={() => setRentalActionTab((prev) => ({ ...prev, [r._id]: 'buyout' }))}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 transition-all tactile cursor-pointer ${
                        activeRentalTab === 'buyout'
                          ? 'bg-primary text-primary-content shadow-sm'
                          : 'bg-base-100 text-base-content/75 hover:bg-base-200'
                      }`}
                    >
                      <ShoppingBag className="size-3.5" /> Buy Permanently
                    </button>
                  )}
                </div>

                {activeRentalTab === 'return' && (
                  <div className="rounded-2xl bg-base-100 p-4 shadow-sm space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setReturnDetails((prev) => ({ ...prev, returnMethod: 'in_person' }))}
                        className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                          returnDetails.returnMethod === 'in_person'
                            ? 'bg-primary/15 text-primary ring-1 ring-primary/40'
                            : 'bg-base-200/70 text-base-content/70'
                        }`}
                      >
                        In-Person Handover
                      </button>
                      <button
                        type="button"
                        onClick={() => setReturnDetails((prev) => ({ ...prev, returnMethod: 'courier' }))}
                        className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                          returnDetails.returnMethod === 'courier'
                            ? 'bg-primary/15 text-primary ring-1 ring-primary/40'
                            : 'bg-base-200/70 text-base-content/70'
                        }`}
                      >
                        Courier Parcel Return
                      </button>
                    </div>

                    {returnDetails.returnMethod === 'courier' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          className="input input-sm input-bordered rounded-xl w-full"
                          placeholder="Courier / Rider name (e.g. Pathao)"
                          value={returnDetails.returnCarrier}
                          onChange={(e) => setReturnDetails((prev) => ({ ...prev, returnCarrier: e.target.value }))}
                        />
                        <input
                          type="text"
                          className="input input-sm input-bordered rounded-xl w-full"
                          placeholder="Tracking ID / phone note"
                          value={returnDetails.returnTrackingNote}
                          onChange={(e) => setReturnDetails((prev) => ({ ...prev, returnTrackingNote: e.target.value }))}
                        />
                      </div>
                    )}

                    <textarea
                      className="textarea textarea-bordered bg-base-100 rounded-2xl w-full text-sm"
                      placeholder="Return condition notes..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                    <ImageUploader photos={photos} onChange={setPhotos} label="Return Condition Photos" />
                    <button
                      type="button"
                      className="btn-arch-solid !py-2.5 !px-6"
                      onClick={() =>
                        runAction(
                          () =>
                            rentalsApi.submitReturn(r._id, {
                              notes,
                              photos,
                              returnMethod: returnDetails.returnMethod,
                              returnCarrier: returnDetails.returnCarrier,
                              returnTrackingNote: returnDetails.returnTrackingNote,
                            }),
                          'Return submitted to seller for inspection!'
                        )
                      }
                    >
                      Submit Return to Seller
                    </button>
                  </div>
                )}

                {activeRentalTab === 'extend' && (
                  <div className="rounded-2xl bg-base-100 p-4 shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-base-content/70">Quick extend:</span>
                      {[3, 7, 14].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setExtendForm((prev) => ({ ...prev, newDueDate: addDaysIso(d) }))}
                          className="rounded-full bg-base-200 hover:bg-primary hover:text-primary-content px-3 py-1 text-xs font-medium transition-colors cursor-pointer"
                        >
                          +{d} days
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold">New Return Date *</span>
                        <input
                          type="date"
                          min={nextDayIso}
                          className="input input-sm input-bordered rounded-xl w-full"
                          value={extendForm.newDueDate}
                          onChange={(e) => setExtendForm((prev) => ({ ...prev, newDueDate: e.target.value }))}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold">Payment Method</span>
                        <select
                          className="select select-sm select-bordered rounded-xl w-full"
                          value={extendForm.paymentMethod}
                          onChange={(e) => setExtendForm((prev) => ({ ...prev, paymentMethod: e.target.value }))}
                        >
                          <option value="cod">Cash on Delivery / Handover</option>
                          <option value="esewa">eSewa</option>
                          <option value="khalti">Khalti</option>
                        </select>
                      </label>
                    </div>
                    {extendDays > 0 && (
                      <div className="rounded-xl bg-base-200/70 p-3 text-xs flex justify-between font-mono tabular-nums">
                        <span>Extra {extendDays} day(s) × {formatNpr(r.dailyRate)}/d × {r.quantity}</span>
                        <strong className="text-primary">{formatNpr(extendFee)}</strong>
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={extendDays <= 0}
                      className="btn-arch-solid !py-2.5 !px-6 disabled:opacity-50"
                      onClick={() =>
                        runAction(
                          () => rentalsApi.extend(r._id, extendForm),
                          `Rental extended by ${extendDays} day(s)!`
                        )
                      }
                    >
                      Confirm Extension
                    </button>
                  </div>
                )}

                {activeRentalTab === 'buyout' && canBuyout && (
                  <div className="rounded-2xl bg-base-100 p-4 shadow-sm space-y-3">
                    <p className="text-xs text-base-content/75">
                      Love this component? Convert your active rental into a <strong>permanent purchase</strong> — your held security deposit is automatically credited toward the sale price.
                    </p>
                    <div className="rounded-xl bg-base-200/70 p-3.5 text-xs space-y-1.5 font-mono tabular-nums">
                      <div className="flex justify-between">
                        <span>Permanent Sale Price ({r.quantity}×)</span>
                        <span>{formatNpr(salePriceTotal)}</span>
                      </div>
                      <div className="flex justify-between text-success">
                        <span>Security Deposit Credited</span>
                        <span>− {formatNpr(depositApplied)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-sm border-t border-base-300/60 pt-1.5">
                        <span>{depositRefund > 0 ? 'Deposit Refund to You' : 'Remaining Balance Due'}</span>
                        <span className="text-primary">{formatNpr(depositRefund > 0 ? depositRefund : balanceDue)}</span>
                      </div>
                    </div>
                    <label className="block space-y-1 max-w-xs">
                      <span className="text-xs font-semibold">Balance Payment Method</span>
                      <select
                        className="select select-sm select-bordered rounded-xl w-full"
                        value={buyoutPaymentMethod}
                        onChange={(e) => setBuyoutPaymentMethod(e.target.value)}
                      >
                        <option value="cod">Cash on Handover / COD</option>
                        <option value="esewa">eSewa</option>
                        <option value="khalti">Khalti</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className="btn-arch-solid !py-2.5 !px-6"
                      onClick={() =>
                        runAction(
                          () => rentalsApi.buyout(r._id, { paymentMethod: buyoutPaymentMethod }),
                          'Purchased permanently! It is now yours.'
                        )
                      }
                    >
                      <ShoppingBag className="size-4" /> Buy &amp; Keep Permanently
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Lender Return Review & Receipt Confirmation */}
            {r.status === 'return_submitted' && isSeller && (
              <div className="space-y-3 pt-2 border-t border-base-300/40">
                <div className="rounded-2xl bg-primary/10 ring-1 ring-primary/25 p-4 space-y-2 text-xs">
                  <div className="font-semibold text-primary flex items-center gap-1.5">
                    <Truck className="size-4" /> Borrower Return Details
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      <strong>Method:</strong>{' '}
                      {r.returnInspection?.returnMethod === 'courier' ? 'Courier Parcel Return' : 'In-Person Handover'}
                    </span>
                    {r.returnInspection?.returnCarrier && (
                      <span><strong>Courier:</strong> {r.returnInspection.returnCarrier}</span>
                    )}
                    {r.returnInspection?.returnTrackingNote && (
                      <span><strong>Tracking:</strong> {r.returnInspection.returnTrackingNote}</span>
                    )}
                  </div>
                  {r.returnInspection?.borrowerNotes && (
                    <p><strong>Borrower Notes:</strong> {r.returnInspection.borrowerNotes}</p>
                  )}
                  {r.returnInspection?.borrowerPhotos?.length > 0 && (
                    <div className="flex gap-2 flex-wrap pt-1">
                      {r.returnInspection.borrowerPhotos.map((p, i) => (
                        <a key={p.url || i} href={p.url} target="_blank" rel="noreferrer">
                          <img
                            src={p.url}
                            alt={`Return photo ${i + 1}`}
                            className="size-16 rounded-xl object-cover shadow-sm hover:scale-105 transition-transform"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <textarea
                  className="textarea textarea-bordered bg-base-100 rounded-2xl w-full text-sm"
                  placeholder="Inspection notes (describe damage if failing)..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                <ImageUploader photos={photos} onChange={setPhotos} label="Inspection Photos" />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-success btn-sm rounded-full tactile"
                    onClick={() =>
                      runAction(
                        () => rentalsApi.inspect(r._id, { passed: true, notes, photos }),
                        'Product received back! Deposit settled.'
                      )
                    }
                  >
                    Confirm Product Received Back &amp; Pass Inspection
                  </button>
                  <button
                    type="button"
                    className="btn btn-error btn-outline btn-sm rounded-full tactile"
                    onClick={() =>
                      runAction(
                        () =>
                          rentalsApi.inspect(r._id, {
                            passed: false,
                            notes,
                            photos,
                            damageDescription: notes || 'Item returned damaged.',
                          }),
                        'Damage dispute opened & settlement frozen.'
                      )
                    }
                  >
                    Report Damage (Open Dispute)
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Timestamped Tracking Timeline */}
      {order.trackingHistory?.length > 0 && (
        <div className="surface-soft p-6 space-y-4">
          <h2 className="font-display font-semibold text-base flex items-center gap-2">
            <Clock className="size-4 text-primary" /> Order &amp; Delivery Timeline
          </h2>
          <ol className="space-y-3 border-l-2 border-base-300/70 pl-4 ml-1">
            {[...order.trackingHistory].reverse().map((ev, idx) => (
              <li key={`${ev.status}-${idx}`} className="relative space-y-0.5">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[21px] top-1.5 size-2.5 rounded-full ${
                    idx === 0 ? 'bg-primary' : 'bg-base-content/30'
                  }`}
                />
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <strong className="text-base-content">{ev.label}</strong>
                  <span className="rounded-full bg-base-100 px-2 py-0.5 font-mono text-[10px] uppercase text-base-content/60">
                    {ev.actorRole}
                  </span>
                  <span className="font-mono text-[11px] text-base-content/55">
                    {new Date(ev.at).toLocaleString()}
                  </span>
                </div>
                {ev.note && <p className="text-xs text-base-content/70">{ev.note}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Dispute section */}
      {dispute ? (
        <div className="rounded-2xl bg-error/15 px-5 py-4 text-xs flex items-start gap-3">
          <AlertTriangle className="size-5 shrink-0 text-error" />
          <div>
            <p className="font-bold">Dispute ({dispute.status}) — {dispute.reason}</p>
            <p>{dispute.description}</p>
            {dispute.resolution?.outcome && (
              <p className="mt-1">
                <strong>Admin Resolution:</strong> {dispute.resolution.outcome} — {dispute.resolution.adminNote}
              </p>
            )}
          </div>
        </div>
      ) : (
        (isBuyer || isSeller) &&
        ['paid_held', 'accepted', 'out_for_delivery', 'handed_over', 'rented', 'returned'].includes(order.status) && (
          <div>
            <button
              type="button"
              className="btn btn-outline btn-error btn-sm rounded-full gap-1 tactile"
              onClick={() => setShowDispute((v) => !v)}
            >
              <AlertTriangle className="size-4" /> Raise Dispute
            </button>
            {showDispute && (
              <form onSubmit={handleSubmitDispute} className="surface-soft p-6 mt-4 space-y-4 ring-1 ring-error/30">
                <select
                  className="select select-sm select-bordered bg-base-100 rounded-xl w-full max-w-xs"
                  value={disputeForm.reason}
                  onChange={(e) => setDisputeForm({ ...disputeForm, reason: e.target.value })}
                >
                  <option value="wrong_item">Wrong Item</option>
                  <option value="faulty">Faulty / Defective</option>
                  <option value="damaged">Damaged</option>
                  <option value="not_received">Not Received</option>
                  {isSeller && <option value="unreturned_lost">Unreturned / Lost (7+ days overdue)</option>}
                  <option value="other">Other</option>
                </select>
                <textarea
                  required
                  minLength={10}
                  className="textarea textarea-bordered bg-base-100 rounded-2xl w-full text-sm"
                  placeholder="Describe the issue clearly for Admin review..."
                  value={disputeForm.description}
                  onChange={(e) => setDisputeForm({ ...disputeForm, description: e.target.value })}
                />
                <ImageUploader
                  photos={disputeForm.photos}
                  onChange={(p) => setDisputeForm({ ...disputeForm, photos: p })}
                  label="Evidence Photos"
                />
                <button type="submit" className="btn btn-error btn-sm rounded-full tactile">Submit Dispute &amp; Freeze Escrow</button>
              </form>
            )}
          </div>
        )
      )}
    </div>
  );
}
