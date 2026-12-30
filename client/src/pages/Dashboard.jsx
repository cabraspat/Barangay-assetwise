import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';

const emptySummary = { totalAssets: 0, availableUnits: 0, activeUtilization: 0, damagedCount: 0 };
const POLL_INTERVAL_MS = 15000;

function dateTime(value) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '—';
}

function isOverdue(loan) {
  return loan.status === 'Borrowed' && loan.dueDate && new Date(loan.dueDate).getTime() < Date.now();
}

export default function Dashboard() {
  const [summary, setSummary] = useState(emptySummary);
  const [activeLoans, setActiveLoans] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [availableAssets, setAvailableAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    let timer;

    async function refreshDashboard() {
      if (!active) return;
      setRefreshing(true);
      try {
        const [analytics, loans, returns, inventory] = await Promise.all([
          apiRequest('/api/analytics/summary'),
          apiRequest('/api/utilization?status=active'),
          apiRequest('/api/utilization?status=Returned&returnCondition=NeedsFollowUp'),
          apiRequest('/api/assets?availableToBorrow=true'),
        ]);
        if (!active) return;
        setSummary(analytics.summary || emptySummary);
        setActiveLoans(loans.utilizations || []);
        setFollowUps(returns.utilizations || []);
        setAvailableAssets(inventory.assets || []);
        setLastUpdated(new Date());
        setError('');
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to refresh the staff dashboard.');
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
          timer = setTimeout(refreshDashboard, POLL_INTERVAL_MS);
        }
      }
    }

    refreshDashboard();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [refreshKey]);

  const damagedAssetDetails = `${summary.damagedCount} asset(s) currently flagged damaged or unserviceable`;

  return (
    <main className="container py-4 py-lg-5 dashboard-page">
      <div className="page-heading mb-4">
        <div>
          <p className="eyebrow mb-2">BARANGAY HULO · STAFF OVERVIEW</p>
          <h1 className="h2 fw-bold mb-1">Dashboard</h1>
          <p className="text-secondary mb-0">Live borrowing, available inventory, and return follow-ups.</p>
        </div>
        <div className="dashboard-refresh d-flex align-items-center gap-3">
          <span className="small text-secondary">{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Waiting for data'}</span>
          <button className="btn btn-outline-primary btn-sm" onClick={() => setRefreshKey((key) => key + 1)} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <section className="row g-3 mb-4" aria-label="Dashboard summary">
        <DashboardMetric label="Total Assets" value={summary.totalAssets} caption="Tracked inventory items" tone="navy" />
        <DashboardMetric label="Available Units" value={summary.availableUnits} caption="Ready to borrow now" tone="green" />
        <DashboardMetric label="Active Loans" value={summary.activeUtilization} caption="Borrowed or currently in use" tone="blue" />
        <DashboardMetric label="Damage Alerts" value={summary.damagedCount} caption={`${followUps.length} returned record(s) need follow-up`} tone="amber" />
      </section>

      <section className="dashboard-note d-flex align-items-start gap-3 mb-4 p-3 p-md-4">
        <span className="dashboard-note-icon" aria-hidden="true">i</span>
        <div>
          <h2 className="h6 fw-bold mb-1">How returns update stock</h2>
          <p className="small text-secondary mb-0">Items returned in Good condition go back into available stock for the next borrower. Damaged or unserviceable returns stay out of available stock and appear below for repair or replacement follow-up.</p>
        </div>
      </section>

      <section className="row g-4">
        <div className="col-lg-7">
          <div className="dashboard-panel card border-0 h-100">
            <div className="card-body p-0">
              <div className="inventory-toolbar p-4">
                <div>
                  <h2 className="h5 fw-bold mb-1">Available to Borrow</h2>
                  <p className="small text-secondary mb-0">All usable assets with stock available, including newly acquired items.</p>
                </div>
                <span className="asset-count badge rounded-pill">{availableAssets.length} items</span>
              </div>
              {loading ? <p className="text-secondary p-4 mb-0">Loading borrowable assets…</p> : availableAssets.length === 0 ? <p className="text-secondary p-4 mb-0">No assets are currently available to borrow.</p> : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0 asset-table available-assets-table">
                    <thead><tr><th>Product ID</th><th>Item Description</th><th>Category</th><th>Available / Total</th><th>Condition</th><th>Action</th></tr></thead>
                    <tbody>{availableAssets.map((asset) => (
                      <tr key={asset._id}>
                        <td><span className="product-id-pill">{asset.productId}</span></td>
                        <td className="fw-semibold">{asset.itemDescription}</td>
                        <td>{asset.category}</td>
                        <td><strong>{asset.availableQuantity}</strong><span className="text-secondary"> / {asset.totalQuantity}</span></td>
                        <td><span className={`condition-pill condition-${asset.condition.toLowerCase().replaceAll(' ', '-')}`}>{asset.condition}</span></td>
                        <td><Link className="btn btn-sm btn-outline-primary" to="/inventory/utilization">Record borrow</Link></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="col-lg-5">
          <div className="dashboard-panel damage-followup-panel card border-0 h-100">
            <div className="card-body p-4">
              <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
                <div><h2 className="h5 fw-bold mb-1">Return &amp; Damage Follow-up</h2><p className="small text-secondary mb-0">Contact borrowers about returned items needing attention.</p></div>
                <span className="damage-count-badge">{followUps.length}</span>
              </div>
              {loading ? <p className="text-secondary small">Loading follow-ups…</p> : followUps.length === 0 ? (
                <div className="empty-followup">No damaged or unserviceable returns need follow-up.</div>
              ) : (
                <div className="followup-list">
                  {followUps.slice(0, 6).map((record) => (
                    <article className="followup-item" key={record._id}>
                      <div className="d-flex justify-content-between gap-2">
                        <strong>{record.borrowerOrPurpose}</strong>
                        <span className={`return-condition-pill return-condition-${record.returnCondition?.toLowerCase()}`}>{record.returnCondition}</span>
                      </div>
                      <div className="small mt-1"><span className="product-id-pill">{record.productId}</span> {record.assetId?.itemDescription}</div>
                      <div className="small text-secondary mt-2">Contact: {record.borrowerContact || 'Not provided'} · {record.quantityUsed} unit(s) · {dateTime(record.returnedAt)}</div>
                      {record.returnNotes && <p className="small mb-0 mt-2">{record.returnNotes}</p>}
                    </article>
                  ))}
                </div>
              )}
              {followUps.length > 6 && <Link className="btn btn-link px-0 mt-2" to="/inventory/utilization">View all {followUps.length} follow-ups</Link>}
            </div>
          </div>
        </div>
      </section>

      <section className="dashboard-panel card border-0 mt-4">
        <div className="card-body p-0">
          <div className="inventory-toolbar d-flex flex-column flex-md-row justify-content-between gap-2 p-4">
            <div>
              <h2 className="h5 fw-bold mb-1">Currently Borrowed Items</h2>
              <p className="small text-secondary mb-0">Active borrowers and live available quantities for each item.</p>
            </div>
            <Link className="btn btn-outline-primary btn-sm align-self-md-center" to="/inventory/utilization">Open Monitoring &amp; Returns</Link>
          </div>
          <div className="table-responsive dashboard-table-responsive">
            <table className="table align-middle mb-0 asset-table dashboard-table">
              <colgroup>
                <col className="dashboard-col-borrower" />
                <col className="dashboard-col-contact" />
                <col className="dashboard-col-item" />
                <col className="dashboard-col-quantity" />
                <col className="dashboard-col-available" />
                <col className="dashboard-col-borrowed" />
                <col className="dashboard-col-due" />
                <col className="dashboard-col-return" />
              </colgroup>
              <thead><tr><th>Borrower / Purpose</th><th>Contact</th><th>Item</th><th>Borrowed Qty</th><th>Available / Total</th><th>Date Borrowed</th><th>Due Date</th><th>Return</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan="8" className="text-center text-secondary py-5">Loading active loans…</td></tr>
                  : activeLoans.length === 0 ? <tr><td colSpan="8" className="text-center text-secondary py-5">No items are currently borrowed.</td></tr>
                    : activeLoans.map((loan) => (
                      <tr key={loan._id} className={isOverdue(loan) ? 'table-danger' : undefined}>
                        <td className={`fw-semibold ${isOverdue(loan) ? 'text-danger' : ''}`}>
                          {loan.borrowerOrPurpose}
                          {isOverdue(loan) && <span className="badge text-bg-danger ms-2">Overdue</span>}
                        </td>
                        <td>{loan.borrowerContact || <span className="text-secondary">Not provided</span>}</td>
                        <td><span className="product-id-pill">{loan.productId}</span><div className="small mt-1">{loan.assetId?.itemDescription || 'Asset details unavailable'}</div></td>
                        <td>{loan.quantityUsed}</td>
                        <td>{loan.assetId ? `${loan.assetId.availableQuantity} / ${loan.assetId.totalQuantity}` : '—'}</td>
                        <td className="dashboard-date-cell">{dateTime(loan.borrowedAt)}</td>
                        <td className={`dashboard-date-cell ${isOverdue(loan) ? 'text-danger fw-semibold' : ''}`}>{dateTime(loan.dueDate)}</td>
                        <td>{loan.assetId?._id ? <Link className="btn btn-sm btn-primary" to="/inventory/utilization">Process return</Link> : <span className="badge text-bg-secondary">Asset unavailable</span>}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <p className="dashboard-poll-caption text-end small text-secondary mt-3 mb-0">{damagedAssetDetails} · Auto-refreshes every 15 seconds.</p>
    </main>
  );
}

function DashboardMetric({ label, value, caption, tone }) {
  return (
    <div className="col-6 col-xl-3">
      <article className={`dashboard-metric-card dashboard-metric-${tone} card border-0 h-100`}>
        <div className="card-body p-3 p-md-4">
          <div className="small fw-semibold text-secondary mb-3">{label}</div>
          <div className="dashboard-metric-value">{value}</div>
          <div className="small text-secondary mt-1">{caption}</div>
        </div>
      </article>
    </div>
  );
}
