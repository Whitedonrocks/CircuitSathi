import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { ordersApi, rentalsApi } from '../api';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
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
        <h1 className="text-2xl font-bold">Orders &amp; Rentals</h1>
        <div role="tablist" className="tabs tabs-boxed">
          <button
            type="button"
            role="tab"
            className={`tab ${tab === 'buying' ? 'tab-active' : ''}`}
            onClick={() => setTab('buying')}
          >
            My Purchases / Rentals
          </button>
          <button
            type="button"
            role="tab"
            className={`tab ${tab === 'selling' ? 'tab-active' : ''}`}
            onClick={() => setTab('selling')}
          >
            Incoming Seller Orders
          </button>
        </div>
      </div>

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
                className="card bg-base-100 border border-base-300 hover:border-primary transition-colors p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{order.orderNumber}</span>
                    <span className={`badge ${meta.cls} badge-sm`}>{meta.label}</span>
                    <span className="badge badge-outline badge-xs uppercase">{order.orderType}</span>
                  </div>
                  <div className="text-xs text-base-content/70">
                    {tab === 'buying' ? `Seller: ${order.sellerId?.name}` : `Buyer: ${order.buyerId?.name}`} ·{' '}
                    {order.items.length} item(s) · {formatDate(order.createdAt)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-primary text-sm">{formatNpr(order.grandTotal)}</div>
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
        <div className="space-y-3 pt-4 border-t border-base-300">
          <h2 className="text-lg font-bold">Active &amp; Past Rentals ({rentals.length})</h2>
          <div className="overflow-x-auto bg-base-100 border border-base-300 rounded-box">
            <table className="table table-sm">
              <thead>
                <tr>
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
                    <tr key={r._id}>
                      <td className="font-medium">{r.listingId?.title || 'Rental'}</td>
                      <td className="text-xs">
                        {formatDate(r.startDate)} → {formatDate(r.dueDate)}
                      </td>
                      <td>{formatNpr(r.depositAmount)}</td>
                      <td>{formatNpr(r.lateFeeAmount)}</td>
                      <td><span className={`badge ${meta.cls} badge-xs`}>{meta.label}</span></td>
                      <td>
                        <Link to={`/orders/${r.orderId?._id || r.orderId}`} className="btn btn-xs btn-ghost">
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
  );
}
