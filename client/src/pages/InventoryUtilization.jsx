import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const emptySummary = {
  totalAssets: 0,
  totalUnits: 0,
  availableUnits: 0,
  lowStockCount: 0,
  damagedCount: 0,
  activeUtilization: 0,
};
const HISTORY_PAGE_SIZE = 5;

function displayDate(value) {
  return value ? new Date(value).toLocaleDateString() : '—';
}

function localDateKey(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function localDateTimeValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function InventoryUtilization() {
  const { isStaff } = useAuth();
  const [summary, setSummary] = useState(emptySummary);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [assetBreakdown, setAssetBreakdown] = useState([]);
  const [assets, setAssets] = useState([]);
  const [utilizations, setUtilizations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [borrowedDateFilter, setBorrowedDateFilter] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [form, setForm] = useState({ assetId: '', borrowerOrPurpose: '', borrowedAt: localDateTimeValue(), quantityUsed: '1', status: 'Borrowed', dueDate: '' });
  const [returnConditionFilter, setReturnConditionFilter] = useState('');
  const [returningId, setReturningId] = useState('');
  const [returnDraft, setReturnDraft] = useState({ returnCondition: 'Good', returnNotes: '' });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const query = new URLSearchParams();
        if (statusFilter) query.set('status', statusFilter);
        if (returnConditionFilter) query.set('returnCondition', returnConditionFilter);
        const utilizationPath = `/api/utilization${query.size ? `?${query.toString()}` : ''}`;
        const [analyticsResult, assetsResult, utilizationResult] = await Promise.all([
          apiRequest('/api/analytics/summary'),
          apiRequest('/api/assets'),
          apiRequest(utilizationPath),
        ]);
        if (!active) return;
        setSummary(analyticsResult.summary || emptySummary);
        setCategoryBreakdown(analyticsResult.utilizationByCategory || []);
        setAssetBreakdown(analyticsResult.utilizationByAsset || []);
        setAssets(assetsResult.assets || []);
        setUtilizations(utilizationResult.utilizations || []);
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load inventory analytics.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [statusFilter, returnConditionFilter]);

  async function refreshAll() {
    const query = new URLSearchParams();
    if (statusFilter) query.set('status', statusFilter);
    if (returnConditionFilter) query.set('returnCondition', returnConditionFilter);
    const utilizationPath = `/api/utilization${query.size ? `?${query.toString()}` : ''}`;
    const [analyticsResult, assetsResult, utilizationResult] = await Promise.all([
      apiRequest('/api/analytics/summary'),
      apiRequest('/api/assets'),
      apiRequest(utilizationPath),
    ]);
    setSummary(analyticsResult.summary || emptySummary);
    setCategoryBreakdown(analyticsResult.utilizationByCategory || []);
    setAssetBreakdown(analyticsResult.utilizationByAsset || []);
    setAssets(assetsResult.assets || []);
    setUtilizations(utilizationResult.utilizations || []);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const result = await apiRequest('/api/utilization', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          borrowedAt: new Date(form.borrowedAt).toISOString(),
          dueDate: new Date(form.dueDate).toISOString(),
          quantityUsed: Number(form.quantityUsed),
        }),
      });
      setNotice(result.message || 'Utilization recorded.');
      setForm({ assetId: '', borrowerOrPurpose: '', borrowedAt: localDateTimeValue(), quantityUsed: '1', status: 'Borrowed', dueDate: '' });
      await refreshAll();
    } catch (requestError) {
      setError(requestError.message || 'Unable to record utilization.');
    } finally {
      setSubmitting(false);
    }
  }

  function beginReturn(id) {
    setReturningId(id);
    setReturnDraft({ returnCondition: 'Good', returnNotes: '' });
  }

  async function handleReturn(event, id) {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      const result = await apiRequest(`/api/utilization/${id}/return`, {
        method: 'PATCH',
        body: JSON.stringify(returnDraft),
      });
      setNotice(result.message || 'Item marked as returned.');
      setReturningId('');
      setReturnDraft({ returnCondition: 'Good', returnNotes: '' });
      await refreshAll();
    } catch (requestError) {
      setError(requestError.message || 'Unable to return this utilization record.');
    }
  }

  const selectedAsset = assets.find((asset) => asset._id === form.assetId);
  const usableAssets = assets.filter((asset) => asset.availableQuantity > 0 && !['Damaged', 'Unserviceable'].includes(asset.condition));
  const maxCategoryCount = Math.max(1, ...categoryBreakdown.map((item) => item.totalRecords));
  const visibleUtilizations = borrowedDateFilter
    ? utilizations.filter((record) => localDateKey(record.borrowedAt) === borrowedDateFilter)
    : utilizations;
  const followUpCount = visibleUtilizations.filter((record) => ['Damaged', 'Unserviceable'].includes(record.returnCondition)).length;
  const historyPageCount = Math.max(1, Math.ceil(visibleUtilizations.length / HISTORY_PAGE_SIZE));
  const currentHistoryPage = Math.min(historyPage, historyPageCount);
  const pagedUtilizations = visibleUtilizations.slice(
    (currentHistoryPage - 1) * HISTORY_PAGE_SIZE,
    currentHistoryPage * HISTORY_PAGE_SIZE,
  );

  return (
    <main className="container py-4 py-lg-5">
      <div className="page-heading mb-4">
        <div>
          <p className="eyebrow mb-2">BARANGAY HULO · OPERATIONS</p>
          <h1 className="h2 fw-bold mb-1">Inventory &amp; Utilization</h1>
          <p className="text-secondary mb-0">Monitor stock levels, borrowing activity, and item returns.</p>
        </div>
        <span className="asset-count badge rounded-pill">{summary.totalAssets} tracked assets</span>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      <section className="row g-3 mb-4" aria-label="Inventory summary">
        <MetricCard label="Total Assets" value={summary.totalAssets} detail={`${summary.totalUnits} total units`} icon="A" />
        <MetricCard label="Available Units" value={summary.availableUnits} detail="Ready for use" icon="✓" />
        <MetricCard label="Low / Damaged" value={summary.lowStockCount + summary.damagedCount} detail={`${summary.lowStockCount} low stock · ${summary.damagedCount} damaged`} icon="!" tone="warning" />
        <MetricCard label="Active Utilization" value={summary.activeUtilization} detail={`${summary.totalUtilizations} records overall`} icon="↗" />
      </section>

      {isStaff && (
        <section className="utilization-form-card card border-0 mb-4">
          <div className="card-body p-4">
            <div className="mb-3">
              <h2 className="h5 fw-bold mb-1">Record utilization</h2>
              <p className="small text-secondary mb-0">Available stock is checked and decremented as one atomic operation.</p>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="utilization-form-grid">
                <div className="utilization-form-field">
                  <label className="form-label" htmlFor="util-asset">Asset</label>
                  <select className="form-select" id="util-asset" required value={form.assetId} onChange={(event) => setForm({ ...form, assetId: event.target.value })}>
                    <option value="" disabled>Select available asset</option>
                    {usableAssets.map((asset) => (
                      <option key={asset._id} value={asset._id}>
                        {asset.productId} · {asset.itemDescription} ({asset.availableQuantity} available)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="utilization-form-field">
                  <label className="form-label" htmlFor="borrower-purpose">Borrower or purpose</label>
                  <input className="form-control" id="borrower-purpose" maxLength="240" required placeholder="Resident, event, or activity" value={form.borrowerOrPurpose} onChange={(event) => setForm({ ...form, borrowerOrPurpose: event.target.value })} />
                </div>
                <div className="utilization-form-field">
                  <label className="form-label" htmlFor="borrowed-at">Date Borrowed</label>
                  <input className="form-control" id="borrowed-at" type="datetime-local" required value={form.borrowedAt} onChange={(event) => setForm({ ...form, borrowedAt: event.target.value })} />
                </div>
                <div className="utilization-form-field">
                  <label className="form-label" htmlFor="quantity-used">Quantity</label>
                  <input className="form-control" id="quantity-used" type="number" min="1" max={selectedAsset?.availableQuantity || undefined} step="1" required value={form.quantityUsed} onChange={(event) => setForm({ ...form, quantityUsed: event.target.value })} />
                </div>
                <div className="utilization-form-field">
                  <label className="form-label" htmlFor="due-date">Due Date / Expected Return</label>
                  <input className="form-control" id="due-date" type="datetime-local" min={form.borrowedAt} required value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
                </div>
                <div className="utilization-form-field">
                  <label className="form-label" htmlFor="util-status">Status</label>
                  <select className="form-select" id="util-status" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                    <option>Borrowed</option>
                    <option>In Use</option>
                  </select>
                </div>
              </div>
              <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 mt-3">
                  <span className="small text-secondary">{selectedAsset ? `${selectedAsset.availableQuantity} unit(s) available for ${selectedAsset.productId}.` : 'Select an asset to see its available stock.'}</span>
                  <button className="btn btn-primary px-4" disabled={submitting || usableAssets.length === 0}>
                    {submitting ? 'Recording…' : 'Record utilization'}
                  </button>
              </div>
            </form>
          </div>
        </section>
      )}

      <section className="row g-4 mb-4">
        <div className="col-lg-5">
          <div className="analytics-card card border-0 h-100">
            <div className="card-body p-4">
              <h2 className="h5 fw-bold mb-1">Utilization by category</h2>
              <p className="small text-secondary mb-4">Recorded activity and active usage by asset category.</p>
              {loading ? <p className="text-secondary small mb-0">Loading breakdown…</p> : categoryBreakdown.length === 0 ? (
                <p className="text-secondary small mb-0">No utilization has been recorded yet.</p>
              ) : categoryBreakdown.map((item) => (
                <div className="category-bar-row" key={item._id}>
                  <div className="d-flex justify-content-between gap-3 mb-2">
                    <span className="fw-semibold">{item._id}</span>
                    <span className="small text-secondary">{item.totalRecords} records · {item.activeCount} active</span>
                  </div>
                  <div className="progress" role="progressbar" aria-label={`${item._id} utilization`} aria-valuenow={item.totalRecords} aria-valuemin="0" aria-valuemax={maxCategoryCount}>
                    <div className="progress-bar" style={{ width: `${(item.totalRecords / maxCategoryCount) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="analytics-card card border-0 h-100">
            <div className="card-body p-4">
              <h2 className="h5 fw-bold mb-1">Most utilized assets</h2>
              <p className="small text-secondary mb-3">Usage records grouped by product ID.</p>
              {loading ? <p className="text-secondary small mb-0">Loading breakdown…</p> : assetBreakdown.length === 0 ? (
                <p className="text-secondary small mb-0">Asset utilization will appear here.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0 utilization-breakdown-table">
                    <thead><tr><th>Asset</th><th>Category</th><th>Active</th><th>Units used</th></tr></thead>
                    <tbody>{assetBreakdown.slice(0, 6).map((item) => (
                      <tr key={item._id || item.productId}>
                        <td><span className="product-id-pill">{item.productId}</span><div className="small mt-1">{item.itemDescription || 'Asset record unavailable'}</div></td>
                        <td>{item.category || '—'}</td><td>{item.activeCount}</td><td>{item.quantityUsed}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="utilization-table-card card border-0">
        <div className="card-body p-0">
          <div className="inventory-toolbar d-flex flex-column flex-xxl-row justify-content-between gap-3 p-4">
            <div><h2 className="h5 fw-bold mb-1">Borrow History &amp; Follow-up / Damage Log</h2><p className="small text-secondary mb-0">{followUpCount} damaged or unserviceable return(s) in this view. Filter by the date an item was borrowed.</p></div>
            <div className="borrow-history-filters">
              <select className="form-select utilization-status-filter" aria-label="Filter utilization records by status" value={statusFilter} onChange={(event) => { setHistoryPage(1); setStatusFilter(event.target.value); }}>
                <option value="">All statuses</option><option>Borrowed</option><option>In Use</option><option>Returned</option>
              </select>
              <select className="form-select utilization-status-filter" aria-label="Filter by return condition" value={returnConditionFilter} onChange={(event) => { setHistoryPage(1); setReturnConditionFilter(event.target.value); }}>
                <option value="">All return conditions</option><option value="NeedsFollowUp">Needs follow-up</option><option>Good</option><option>Damaged</option><option>Unserviceable</option>
              </select>
              <div className="borrow-date-filter">
                <input className="form-control borrow-date-input" type="date" aria-label="Filter borrow history by date borrowed" value={borrowedDateFilter} onChange={(event) => { setHistoryPage(1); setBorrowedDateFilter(event.target.value); }} />
                {borrowedDateFilter && <button className="btn btn-outline-secondary text-nowrap" type="button" onClick={() => { setHistoryPage(1); setBorrowedDateFilter(''); }}>Clear date</button>}
              </div>
            </div>
          </div>
          <div className="borrow-history-table-wrap">
            <table className={`table align-middle mb-0 asset-table borrow-history-table ${isStaff ? 'borrow-history-table-staff' : 'borrow-history-table-resident'}`}>
              <colgroup>
                <col className="history-col-asset" /><col className="history-col-borrower" /><col className="history-col-date" />
                <col className="history-col-quantity" /><col className="history-col-due" /><col className="history-col-status" />
                <col className="history-col-condition" /><col className="history-col-notes" />
                {isStaff && <col className="history-col-action" />}
              </colgroup>
              <thead><tr><th>Asset</th><th>Borrower or Purpose</th><th>Date Borrowed</th><th>Quantity</th><th>Due Date / Expected Return</th><th>Status</th><th>Return condition</th><th>Return notes</th>{isStaff && <th>Action</th>}</tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={isStaff ? 9 : 8} className="text-center text-secondary py-5">Loading utilization records…</td></tr>
                  : visibleUtilizations.length === 0 ? <tr><td colSpan={isStaff ? 9 : 8} className="text-center text-secondary py-5">{borrowedDateFilter ? 'No items were borrowed on this date.' : 'No utilization records found.'}</td></tr>
                    : pagedUtilizations.map((record) => (
                      <tr key={record._id}>
                        <td><span className="product-id-pill">{record.productId}</span><div className="small mt-1">{record.assetId?.itemDescription || 'Asset record unavailable'}</div></td>
                        <td>{record.borrowerOrPurpose}</td>
                        <td>{displayDate(record.borrowedAt)}</td>
                        <td>{record.quantityUsed}</td>
                        <td>{displayDate(record.dueDate)}</td>
                        <td><span className={`util-status-pill util-status-${record.status.toLowerCase().replaceAll(' ', '-')}`}>{record.status}</span></td>
                        <td>{record.returnCondition ? <span className={`return-condition-pill return-condition-${record.returnCondition.toLowerCase()}`}>{record.returnCondition}</span> : <span className="text-secondary">—</span>}</td>
                        <td className="return-notes-cell">{record.returnNotes || <span className="text-secondary">—</span>}</td>
                        {isStaff && (
                          <td className="return-action-cell">
                            {record.status === 'Returned' ? <span className="small text-secondary">Returned {displayDate(record.returnedAt)}</span> : !record.assetId?._id ? (
                              <span className="small text-secondary" title="The asset record is unavailable, so this loan cannot be returned through the system.">Asset unavailable · return disabled</span>
                            ) : returningId === record._id ? (
                              <form className="return-form" onSubmit={(event) => handleReturn(event, record._id)}>
                                <label className="form-label small fw-semibold mb-1" htmlFor={`return-condition-${record._id}`}>Item condition</label>
                                <select className="form-select form-select-sm mb-2" id={`return-condition-${record._id}`} value={returnDraft.returnCondition} required onChange={(event) => setReturnDraft({ ...returnDraft, returnCondition: event.target.value })}>
                                  <option>Good</option><option>Damaged</option><option>Unserviceable</option>
                                </select>
                                <label className="form-label small fw-semibold mb-1" htmlFor={`return-notes-${record._id}`}>Notes <span className="text-secondary fw-normal">(optional)</span></label>
                                <textarea className="form-control form-control-sm mb-2" id={`return-notes-${record._id}`} rows="2" maxLength="1000" placeholder="Describe any damage or return details" value={returnDraft.returnNotes} onChange={(event) => setReturnDraft({ ...returnDraft, returnNotes: event.target.value })} />
                                <div className="d-flex gap-2">
                                  <button className="btn btn-sm btn-primary" type="submit">Save return</button>
                                  <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setReturningId('')}>Cancel</button>
                                </div>
                              </form>
                            ) : <button className="btn btn-sm btn-outline-primary" onClick={() => beginReturn(record._id)}>Mark returned</button>}
                          </td>
                        )}
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          {!loading && historyPageCount > 1 && (
            <nav className="borrow-history-pagination p-3" aria-label="Borrow history pagination">
              <ul className="pagination justify-content-center mb-0">
                <li className={`page-item ${currentHistoryPage === 1 ? 'disabled' : ''}`}>
                  <button className="page-link" type="button" disabled={currentHistoryPage === 1} onClick={() => setHistoryPage(currentHistoryPage - 1)}>Previous</button>
                </li>
                {Array.from({ length: historyPageCount }, (_, index) => index + 1).map((page) => (
                  <li className={`page-item ${page === currentHistoryPage ? 'active' : ''}`} key={page}>
                    <button className="page-link" type="button" aria-current={page === currentHistoryPage ? 'page' : undefined} onClick={() => setHistoryPage(page)}>{page}</button>
                  </li>
                ))}
                <li className={`page-item ${currentHistoryPage === historyPageCount ? 'disabled' : ''}`}>
                  <button className="page-link" type="button" disabled={currentHistoryPage === historyPageCount} onClick={() => setHistoryPage(currentHistoryPage + 1)}>Next</button>
                </li>
              </ul>
            </nav>
          )}
        </div>
      </section>
    </main>
  );
}

function MetricCard({ label, value, detail, icon, tone = 'navy' }) {
  return (
    <div className="col-6 col-xl-3">
      <article className={`metric-card card border-0 metric-${tone}`}>
        <div className="card-body p-3 p-md-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <span className="small fw-semibold text-secondary">{label}</span>
            <span className="metric-icon">{icon}</span>
          </div>
          <div className="metric-value">{value}</div>
          <div className="small text-secondary mt-1">{detail}</div>
        </div>
      </article>
    </div>
  );
}
