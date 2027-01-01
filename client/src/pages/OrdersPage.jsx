import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Truck } from 'lucide-react';
import { ordersApi, rentalsApi } from '../api';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import AnimatedTabs from '../components/common/AnimatedTabs';
import { formatDate, formatNpr, statusBadgeMeta } from '../utils/format';
import { usePageTitle } from '../hooks/usePageTitle';

export default function OrdersPage() {
  usePageTitle('Orders & Rentals');
  const [tab, setTab] = useState('buying');
  const [orders, setOrders] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const role = tab === 'selling' ? 'seller' : 'buyer';
    const rRole = tab === 'selling' ? 'lender' : 'borrower';
    Promise.all([
      ordersApi.list({ role }),
      rentalsApi.list({ role: rRole }),
    ])
      .then(([oRes, rRes]) => {
        setOrders(oRes.data.data || []);
        setRentals(rRes.data.data || []);
      })
      .finally(() => setLoading(false));
  }, [tab]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-medium">Orders &amp; Rentals</h1>
        <AnimatedTabs
          ariaLabel="Order role tabs"
          activeId={tab}
          onChange={setTab}
          tabs={[
            { id: 'buying', label: 'My Purchases / Rentals' },
            { id: 'selling', label: 'Incoming Seller Orders' },
          ]}
        />
      </div>

      <div key={tab} className="animate-page-enter space-y-6">
      {loading ? (
        <LoadingSpinner label="Loading orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title={tab === 'buying' ? 'No orders placed yet' : 'No incoming seller orders'}
          description="Orders placed through CircuitSathi checkout will appear here."
          action={<Link to="/catalog" className="btn btn-primary btn-sm">Browse Marketplace</Link>}
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const meta = statusBadgeMeta(order.status);
            return (
              <Link
                key={order._id}
                to={`/orders/${order._id}`}
                className="rounded-2xl bg-base-100 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-sm">{order.orderNumber}</span>
                    <span className={`badge ${meta.cls} badge-sm rounded-full gap-1`}>
                      {order.status === 'out_for_delivery' && (
                        <span className="relative flex size-1.5" aria-hidden="true">
                          <span className="animate-led-ring absolute inline-flex h-full w-full rounded-full bg-primary-content" />
                          <span className="relative inline-flex rounded-full size-1.5 bg-primary-content" />
                        </span>
                      )}
                      {meta.label}
                    </span>
                    <span className="rounded-full bg-base-200/80 px-2.5 py-0.5 font-mono text-[10px] uppercase">{order.orderType}</span>
                    {order.paymentMethod && (
                      <span className="rounded-full bg-primary/10 text-primary px-2.5 py-0.5 font-mono text-[10px] uppercase">
                        {order.paymentMethod === 'cod'
                          ? 'COD'
                          : order.paymentMethod === 'esewa'
                            ? 'eSewa'
                            : 'Khalti'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-base-content/70 flex flex-wrap items-center gap-x-1.5">
                    <span>
                      {tab === 'buying' ? `Seller: ${order.sellerId?.name}` : `Buyer: ${order.buyerId?.name}`} ·{' '}
                      {order.items.length} item(s) · {formatDate(order.createdAt)}
                      {order.deliveryAddress?.city ? ` · Deliver to ${order.deliveryAddress.city}` : ''}
                    </span>
                    {order.status === 'out_for_delivery' && (
                      <span className="inline-flex items-center gap-1 text-primary font-medium">
                        · <Truck className="size-3" />
                        {order.deliveryTracking?.carrierName ? `Via ${order.deliveryTracking.carrierName}` : 'On the way'}
                        {order.deliveryTracking?.estimatedDelivery ? ` (ETA ${order.deliveryTracking.estimatedDelivery})` : ''}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold font-mono tabular-nums text-primary text-sm">{formatNpr(order.grandTotal)}</div>
                  <div className="text-[11px] text-base-content/60 capitalize">
                    Escrow: {order.settlementStatus}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {!loading && rentals.length > 0 && (
        <div className="space-y-3 pt-4">
          <h2 className="font-display text-lg font-bold">Active &amp; Past Rentals ({rentals.length})</h2>
          <div className="overflow-x-auto bg-base-100 shadow-sm rounded-2xl p-2">
            <table className="table table-sm">
              <thead>
                <tr className="border-base-300/50">
                  <th>Item</th>
                  <th>Window</th>
                  <th>Deposit</th>
                  <th>Late Fee</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rentals.map((r) => {
                  const meta = statusBadgeMeta(r.status);
                  return (
                    <tr key={r._id} className="hover:bg-base-200/50 transition-colors border-base-300/40">
                      <td className="font-medium">{r.listingId?.title || 'Rental'}</td>
                      <td className="text-xs font-mono">
                        {formatDate(r.startDate)} → {formatDate(r.dueDate)}
                      </td>
                      <td className="font-mono tabular-nums">{formatNpr(r.depositAmount)}</td>
                      <td className="font-mono tabular-nums">{formatNpr(r.lateFeeAmount)}</td>
                      <td><span className={`badge ${meta.cls} badge-xs rounded-full`}>{meta.label}</span></td>
                      <td>
                        <Link
                          to={`/orders/${r.orderId?._id || r.orderId}`}
                          className="rounded-full bg-base-200/80 hover:bg-primary hover:text-primary-content px-3 py-1 text-xs transition-colors"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
