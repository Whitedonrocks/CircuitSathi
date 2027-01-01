import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Check, X, Ban, RefreshCw } from 'lucide-react';
import { adminApi, componentsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/common/LoadingSpinner';
import AnimatedTabs from '../components/common/AnimatedTabs';
import { formatDate, formatNpr, getComponentImage, getListingImage, statusBadgeMeta } from '../utils/format';
import { usePageTitle } from '../hooks/usePageTitle';

const TABS = [
  { id: 'overview', label: 'Reports' },
  { id: 'moderation', label: 'Moderation' },
  { id: 'disputes', label: 'Disputes' },
  { id: 'components', label: 'Components' },
  { id: 'requests', label: 'Requests' },
  { id: 'users', label: 'Users' },
  { id: 'settings', label: 'Settings' },
  { id: 'logs', label: 'Audit Logs' },
];

export default function AdminDashboardPage() {
  usePageTitle('Admin Console');
  const { showToast } = useToast();

  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState(null);
  const [pendingListings, setPendingListings] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [components, setComponents] = useState([]);
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);

  const [rejectReasons, setRejectReasons] = useState({});
  const [resolutionDrafts, setResolutionDrafts] = useState({});
  const [newComp, setNewComp] = useState({
    name: '',
    category: 'Sensor',
    componentRole: 'part',
    description: '',
    logicVoltage: '3.3',
    interfaces: 'i2c',
    currentDrawMa: '10',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rep, pend, dsp, comp, reqs, usr, set, lg] = await Promise.all([
        adminApi.reports(),
        adminApi.pendingListings(),
        adminApi.disputes(),
        componentsApi.list({ includeRestricted: 'true' }),
        adminApi.componentRequests(),
        adminApi.users(),
        adminApi.settings(),
        adminApi.auditLogs(),
      ]);
      setReports(rep.data.data);
      setPendingListings(pend.data.data || []);
      setDisputes(dsp.data.data || []);
      setComponents(comp.data.data || []);
      setRequests(reqs.data.data || []);
      setUsers(usr.data.data || []);
      setSettings(set.data.data);
      setLogs(lg.data.data || []);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const act = async (fn, msg) => {
    try {
      await fn();
      showToast(msg, 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCreateComponent = async (e) => {
    e.preventDefault();
    const ifaceArr = newComp.interfaces.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    await act(
      () =>
        adminApi.createComponent({
          name: newComp.name,
          category: newComp.category,
          componentRole: newComp.componentRole,
          description: newComp.description,
          specs: {
            logicVoltage: newComp.logicVoltage ? Number(newComp.logicVoltage) : null,
            supplyRail: Number(newComp.logicVoltage) === 5 ? '5v' : '3.3v',
            interfaces: ifaceArr,
            currentDrawMa: newComp.currentDrawMa ? Number(newComp.currentDrawMa) : null,
            pinsRequired: {
              digital: ifaceArr.includes('digital') ? 1 : 0,
              analog: ifaceArr.includes('analog') ? 1 : 0,
              pwm: ifaceArr.includes('pwm') ? 1 : 0,
              i2c: ifaceArr.includes('i2c') ? 1 : 0,
              spi: ifaceArr.includes('spi') ? 1 : 0,
              uart: ifaceArr.includes('uart') ? 1 : 0,
            },
          },
        }),
      'Component added to catalog!'
    );
    setNewComp({ name: '', category: 'Sensor', componentRole: 'part', description: '', logicVoltage: '3.3', interfaces: 'i2c', currentDrawMa: '10' });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-medium tracking-tight flex items-center gap-2">
          <ShieldCheck className="size-7 text-primary" /> Admin Console
        </h1>
        <button type="button" className="btn-arch tactile" onClick={loadAll}>
          <RefreshCw className="size-4" /> Refresh
        </button>
      </div>

      <AnimatedTabs
        variant="underline"
        ariaLabel="Admin console sections"
        activeId={tab}
        onChange={setTab}
        tabs={TABS.map((t) => ({
          ...t,
          badge:
            t.id === 'moderation'
              ? pendingListings.length
              : t.id === 'disputes'
                ? disputes.filter((d) => d.status !== 'resolved').length
                : 0,
          badgeTone: t.id === 'disputes' ? 'error' : 'warning',
        }))}
      />

      {loading ? (
        <LoadingSpinner label="Loading admin console..." />
      ) : (
        <div key={tab} className="animate-page-enter">
          {tab === 'overview' && reports && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-3xl bg-base-100 shadow-sm hover:shadow-md transition-shadow p-6 space-y-1">
                  <div className="text-xs font-mono uppercase tracking-wider text-base-content/55">Total GMV</div>
                  <div className="font-display text-2xl font-semibold text-primary tabular-nums">{formatNpr(reports.totalGmv)}</div>
                  <div className="text-xs text-base-content/60">{reports.sales.count} sales · {reports.rentals.count} rentals</div>
                </div>
                <div className="rounded-3xl bg-base-100 shadow-sm hover:shadow-md transition-shadow p-6 space-y-1">
                  <div className="text-xs font-mono uppercase tracking-wider text-base-content/55">Commission Earned</div>
                  <div className="font-display text-2xl font-semibold text-success tabular-nums">{formatNpr(reports.totalCommissionEarned)}</div>
                  <div className="text-xs text-base-content/60">Never on deposits or refunds</div>
                </div>
                <div className="rounded-3xl bg-base-100 shadow-sm hover:shadow-md transition-shadow p-6 space-y-1">
                  <div className="text-xs font-mono uppercase tracking-wider text-base-content/55">Pending Queue</div>
                  <div className="font-display text-2xl font-semibold text-warning tabular-nums">{reports.pendingListings}</div>
                  <div className="text-xs text-base-content/60">{reports.openDisputes} open dispute(s)</div>
                </div>
                <div className="rounded-3xl bg-base-100 shadow-sm hover:shadow-md transition-shadow p-6 space-y-1">
                  <div className="text-xs font-mono uppercase tracking-wider text-base-content/55">Users / Overdue</div>
                  <div className="font-display text-2xl font-semibold tabular-nums">{reports.totalUsers} / <span className="text-error">{reports.overdueRentals}</span></div>
                  <div className="text-xs text-base-content/60">Active overdue rentals</div>
                </div>
              </div>

              <div className="surface-soft p-6 space-y-4">
                <h2 className="font-display font-semibold text-base">Most Popular Components</h2>
                {(reports.popularComponents || []).length === 0 ? (
                  <p className="text-xs text-base-content/60">No completed/paid order items yet.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {reports.popularComponents.map((pc) => (
                      <li key={pc._id} className="flex justify-between items-center rounded-2xl bg-base-100 shadow-sm px-4 py-3">
                        <span>{pc.titleSample}</span>
                        <strong className="font-mono tabular-nums">{pc.unitsSoldOrRented} unit(s)</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === 'moderation' && (
            <div className="space-y-4">
              {pendingListings.length === 0 ? (
                <div className="surface-soft p-6 text-sm text-base-content/75">Moderation queue is clear!</div>
              ) : (
                pendingListings.map((l) => (
                  <div key={l._id} className="rounded-2xl bg-base-100 shadow-sm hover:shadow-md transition-shadow p-6 space-y-4">
                    <div className="flex flex-wrap justify-between gap-2">
                      <div className="flex items-center gap-4">
                        {getListingImage(l) && (
                          <img
                            src={getListingImage(l)}
                            alt=""
                            className="size-14 rounded-xl object-cover shadow-sm bg-base-200 shrink-0"
                          />
                        )}
                        <div>
                          <h3 className="font-display font-semibold text-sm">{l.title}</h3>
                          <p className="text-xs text-base-content/70">
                            Seller: {l.sellerId?.name} ({l.sellerId?.email}) · Component: {l.componentId?.name} · {l.condition} · {l.listingType}
                          </p>
                        </div>
                      </div>
                      <div className="text-xs font-mono font-semibold tabular-nums">
                        {l.salePrice != null && formatNpr(l.salePrice)}{' '}
                        {l.dailyRate != null && `(${formatNpr(l.dailyRate)}/d)`}
                      </div>
                    </div>
                    <p className="text-xs text-base-content/80">{l.description}</p>
                    <div className="flex flex-wrap gap-2 items-center">
                      <button
                        type="button"
                        className="btn btn-success btn-xs rounded-full gap-1 tactile"
                        onClick={() => act(() => adminApi.moderateListing(l._id, { decision: 'approve' }), 'Listing approved!')}
                      >
                        <Check className="size-3.5" /> Approve
                      </button>
                      <input
                        type="text"
                        className="input input-xs input-bordered rounded-full bg-base-200/50 flex-1 min-w-[200px]"
                        placeholder="Rejection reason (required if rejecting)..."
                        value={rejectReasons[l._id] || ''}
                        onChange={(e) => setRejectReasons({ ...rejectReasons, [l._id]: e.target.value })}
                      />
                      <button
                        type="button"
                        className="btn btn-error btn-outline btn-xs rounded-full gap-1 tactile"
                        onClick={() =>
                          act(
                            () =>
                              adminApi.moderateListing(l._id, {
                                decision: 'reject',
                                reason: rejectReasons[l._id] || 'Does not meet guidelines.',
                              }),
                            'Listing rejected.'
                          )
                        }
                      >
                        <X className="size-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'disputes' && (
            <div className="space-y-4">
              {disputes.length === 0 ? (
                <div className="surface-soft p-6 text-sm text-base-content/75">No disputes recorded.</div>
              ) : (
                disputes.map((d) => {
                  const draft = resolutionDrafts[d._id] || {
                    outcome: 'full_refund',
                    refundAmount: d.orderId?.grandTotal || 0,
                    depositDeduction: 0,
                    adminNote: '',
                  };
                  return (
                    <div key={d._id} className="rounded-2xl bg-base-100 shadow-sm hover:shadow-md transition-shadow p-6 space-y-3">
                      <div className="flex flex-wrap justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display font-bold text-sm">{d.orderId?.orderNumber}</span>
                          <span className={`badge ${statusBadgeMeta(d.status).cls} badge-xs rounded-full`}>{d.status}</span>
                          <span className="rounded-full bg-base-200/80 px-2.5 py-0.5 text-[10px] font-mono">{d.reason}</span>
                        </div>
                        <span className="text-xs font-mono text-base-content/60">{formatDate(d.createdAt)}</span>
                      </div>
                      <p className="text-xs">
                        <strong>{d.raisedBy?.name}</strong> vs <strong>{d.againstUserId?.name}</strong> — {d.description}
                      </p>
                      {d.status === 'resolved' ? (
                        <div className="text-xs bg-base-200/70 rounded-xl p-3">
                          Resolved: <strong>{d.resolution?.outcome}</strong> · {d.resolution?.adminNote}
                        </div>
                      ) : (
                        <div className="grid sm:grid-cols-4 gap-2 pt-2 border-t border-base-300/40">
                          <select
                            className="select select-xs select-bordered rounded-xl"
                            value={draft.outcome}
                            onChange={(e) => setResolutionDrafts({ ...resolutionDrafts, [d._id]: { ...draft, outcome: e.target.value } })}
                          >
                            <option value="full_refund">Full Refund (0% comm)</option>
                            <option value="partial_refund">Partial Refund</option>
                            <option value="release_to_seller">Release to Seller</option>
                            <option value="forfeit_deposit">Forfeit Deposit</option>
                          </select>
                          <input
                            type="number"
                            className="input input-xs input-bordered rounded-xl"
                            placeholder="Refund/Deduction NPR"
                            value={draft.outcome === 'forfeit_deposit' ? draft.depositDeduction : draft.refundAmount}
                            onChange={(e) =>
                              setResolutionDrafts({
                                ...resolutionDrafts,
                                [d._id]:
                                  draft.outcome === 'forfeit_deposit'
                                    ? { ...draft, depositDeduction: Number(e.target.value) }
                                    : { ...draft, refundAmount: Number(e.target.value) },
                              })
                            }
                          />
                          <input
                            type="text"
                            className="input input-xs input-bordered rounded-xl"
                            placeholder="Admin resolution note..."
                            value={draft.adminNote}
                            onChange={(e) => setResolutionDrafts({ ...resolutionDrafts, [d._id]: { ...draft, adminNote: e.target.value } })}
                          />
                          <button
                            type="button"
                            className="btn btn-primary btn-xs rounded-full tactile"
                            onClick={() =>
                              act(
                                () =>
                                  adminApi.resolveDispute(d._id, {
                                    ...draft,
                                    adminNote: draft.adminNote || 'Resolved by admin.',
                                  }),
                                'Dispute resolved & both parties emailed!'
                              )
                            }
                          >
                            Resolve Dispute
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'components' && (
            <div className="space-y-6">
              <form onSubmit={handleCreateComponent} className="surface-soft p-6 grid sm:grid-cols-3 lg:grid-cols-4 gap-3 items-end">
                <input
                  required
                  className="input input-xs input-bordered bg-base-100 rounded-xl"
                  placeholder="Component Name"
                  value={newComp.name}
                  onChange={(e) => setNewComp({ ...newComp, name: e.target.value })}
                />
                <input
                  required
                  className="input input-xs input-bordered bg-base-100 rounded-xl"
                  placeholder="Category"
                  value={newComp.category}
                  onChange={(e) => setNewComp({ ...newComp, category: e.target.value })}
                />
                <select
                  className="select select-xs select-bordered bg-base-100 rounded-xl"
                  value={newComp.componentRole}
                  onChange={(e) => setNewComp({ ...newComp, componentRole: e.target.value })}
                >
                  <option value="part">Part</option>
                  <option value="board">Board</option>
                </select>
                <input
                  className="input input-xs input-bordered bg-base-100 rounded-xl"
                  placeholder="Logic V (e.g. 3.3)"
                  value={newComp.logicVoltage}
                  onChange={(e) => setNewComp({ ...newComp, logicVoltage: e.target.value })}
                />
                <input
                  className="input input-xs input-bordered bg-base-100 rounded-xl"
                  placeholder="Interfaces (e.g. i2c,digital)"
                  value={newComp.interfaces}
                  onChange={(e) => setNewComp({ ...newComp, interfaces: e.target.value })}
                />
                <input
                  className="input input-xs input-bordered bg-base-100 rounded-xl"
                  placeholder="Current (mA)"
                  value={newComp.currentDrawMa}
                  onChange={(e) => setNewComp({ ...newComp, currentDrawMa: e.target.value })}
                />
                <button type="submit" className="btn-arch-solid justify-center !py-1.5 sm:col-span-2">Add Component</button>
              </form>

              <div className="overflow-x-auto bg-base-100 rounded-2xl shadow-sm p-2">
                <table className="table table-xs">
                  <thead>
                    <tr className="border-base-300/50">
                      <th>Name</th>
                      <th>Role</th>
                      <th>Category</th>
                      <th>Logic V</th>
                      <th>Interfaces</th>
                      <th>Flags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {components.map((c) => (
                      <tr key={c._id} className="hover:bg-base-200/50 transition-colors border-base-300/40">
                        <td className="font-medium">
                          <div className="flex items-center gap-2">
                            {getComponentImage(c) && (
                              <img
                                src={getComponentImage(c)}
                                alt=""
                                className="size-9 rounded-xl object-cover shadow-sm bg-base-200 shrink-0"
                                loading="lazy"
                              />
                            )}
                            <span>{c.name}</span>
                          </div>
                        </td>
                        <td className="capitalize">{c.componentRole}</td>
                        <td>{c.category}</td>
                        <td className="font-mono">{c.specs?.logicVoltage ?? '—'}</td>
                        <td className="uppercase font-mono">{(c.specs?.interfaces || []).join(', ')}</td>
                        <td>
                          {c.isMainsVoltage && <span className="badge badge-error badge-xs rounded-full mr-1">Mains Blocked</span>}
                          {!c.isActive && <span className="badge badge-ghost badge-xs rounded-full">Inactive</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'requests' && (
            <div className="space-y-4">
              {requests.length === 0 ? (
                <div className="surface-soft p-6 text-sm text-base-content/75">No component requests.</div>
              ) : (
                requests.map((r) => (
                  <div key={r._id} className="rounded-2xl bg-base-100 shadow-sm hover:shadow-md transition-shadow p-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-display font-bold text-sm">
                        {r.name} <span className={`badge ${statusBadgeMeta(r.status).cls} badge-xs rounded-full ml-1`}>{r.status}</span>
                      </div>
                      <div className="text-xs text-base-content/70">
                        {r.category} · Requested by {r.requestedBy?.name} · {r.notes}
                      </div>
                    </div>
                    {r.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-success btn-xs rounded-full tactile"
                          onClick={() => act(() => adminApi.moderateComponentRequest(r._id, { decision: 'approve', adminNote: 'Approved' }), 'Approved!')}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-error btn-outline btn-xs rounded-full tactile"
                          onClick={() => act(() => adminApi.moderateComponentRequest(r._id, { decision: 'reject', adminNote: 'Out of scope' }), 'Rejected.')}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'users' && (
            <div className="overflow-x-auto bg-base-100 rounded-2xl shadow-sm p-2">
              <table className="table table-xs">
                <thead>
                  <tr className="border-base-300/50">
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id} className="hover:bg-base-200/50 transition-colors border-base-300/40">
                      <td className="font-medium">{u.name}</td>
                      <td>{u.email}</td>
                      <td className="uppercase font-mono">{u.role}</td>
                      <td>
                        {u.isSuspended ? (
                          <span className="badge badge-error badge-xs rounded-full">Suspended</span>
                        ) : u.isVerified ? (
                          <span className="badge badge-success badge-xs rounded-full">Verified</span>
                        ) : (
                          <span className="badge badge-warning badge-xs rounded-full">Unverified</span>
                        )}
                      </td>
                      <td>
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            className={`btn btn-xs rounded-full gap-1 tactile ${u.isSuspended ? 'btn-success' : 'btn-error btn-outline'}`}
                            onClick={() =>
                              act(
                                () =>
                                  adminApi.suspendUser(u._id, {
                                    suspended: !u.isSuspended,
                                    reason: !u.isSuspended ? 'Policy violation' : '',
                                  }),
                                u.isSuspended ? 'User reinstated.' : 'User suspended & sessions revoked.'
                              )
                            }
                          >
                            <Ban className="size-3" /> {u.isSuspended ? 'Unsuspend' : 'Suspend'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'settings' && settings && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act(
                  () =>
                    adminApi.updateSettings({
                      commissionRatePercent: Number(settings.commissionRatePercent),
                      lateFeeMultiplier: Number(settings.lateFeeMultiplier),
                      maxLateFeePercentOfDeposit: Number(settings.maxLateFeePercentOfDeposit),
                      disputeWindowDays: Number(settings.disputeWindowDays),
                      reservationTimeoutMinutes: Number(settings.reservationTimeoutMinutes),
                      sellerAcceptTimeoutHours: Number(settings.sellerAcceptTimeoutHours),
                      lostItemGraceDays: Number(settings.lostItemGraceDays),
                    }),
                  'Platform settings updated!'
                );
              }}
              className="surface-soft p-6 sm:p-8 max-w-2xl grid sm:grid-cols-2 gap-4"
            >
              {[
                ['commissionRatePercent', 'Commission Rate (0–20%)'],
                ['lateFeeMultiplier', 'Late Fee Multiplier (× dailyRate)'],
                ['maxLateFeePercentOfDeposit', 'Max Late Fee (% of Deposit)'],
                ['disputeWindowDays', 'Dispute / Auto-Confirm Window (Days)'],
                ['reservationTimeoutMinutes', 'Reservation Timeout (Minutes)'],
                ['sellerAcceptTimeoutHours', 'Seller Accept SLA (Hours)'],
                ['lostItemGraceDays', 'Lost Item Escalation (Overdue Days)'],
              ].map(([key, label]) => (
                <label key={key} className="block space-y-1">
                  <span className="text-xs font-semibold">{label}</span>
                  <input
                    type="number"
                    step="0.1"
                    className="input input-sm input-bordered bg-base-100 rounded-xl w-full"
                    value={settings[key] ?? ''}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                  />
                </label>
              ))}
              <div className="sm:col-span-2 pt-2">
                <button type="submit" className="btn-arch-solid !py-2.5 !px-6">Save Platform Settings</button>
              </div>
            </form>
          )}

          {tab === 'logs' && (
            <div className="overflow-x-auto bg-base-100 rounded-2xl shadow-sm p-2">
              <table className="table table-xs">
                <thead>
                  <tr className="border-base-300/50">
                    <th>Time</th>
                    <th>Admin</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((lg) => (
                    <tr key={lg._id} className="hover:bg-base-200/50 transition-colors border-base-300/40">
                      <td className="whitespace-nowrap font-mono">{new Date(lg.createdAt).toLocaleString()}</td>
                      <td>{lg.adminId?.name || 'Admin'}</td>
                      <td className="font-mono">{lg.action}</td>
                      <td>{lg.targetType}</td>
                      <td>{lg.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
