import { useEffect, useState } from 'react';
import { apiRequest } from '../services/api';

const PRIORITIES = [
  { key: 'Critical', detail: 'Immediate review', tone: 'critical' },
  { key: 'High', detail: 'Plan soon', tone: 'high' },
  { key: 'Moderate', detail: 'Monitor demand', tone: 'moderate' },
  { key: 'Healthy', detail: 'Stock adequate', tone: 'healthy' },
];

export default function Procurement() {
  const [recommendations, setRecommendations] = useState([]);
  const [prioritySummary, setPrioritySummary] = useState({ Critical: 0, High: 0, Moderate: 0, Healthy: 0 });
  const [generatedAt, setGeneratedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/procurement/recommendations')
      .then((result) => {
        if (!active) return;
        setRecommendations(result.recommendations || []);
        setPrioritySummary(result.prioritySummary || { Critical: 0, High: 0, Moderate: 0, Healthy: 0 });
        setGeneratedAt(result.generatedAt || null);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load procurement recommendations.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <main className="container py-4 py-lg-5">
      <div className="page-heading mb-4">
        <div>
          <p className="eyebrow mb-2">BARANGAY HULO · PLANNING</p>
          <h1 className="h2 fw-bold mb-1">Predictive Procurement</h1>
          <p className="text-secondary mb-0">Prioritize restocking using current inventory and recent borrowing demand.</p>
        </div>
        {generatedAt && <span className="small text-secondary">Updated {new Date(generatedAt).toLocaleString()}</span>}
      </div>

      <div className="alert procurement-method-note border-0 mb-4">
        Recommendations use the last 90 days of utilization records and target a 30-day demand buffer. Review suggestions before purchasing.
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <section className="row g-3 mb-4" aria-label="Recommendation priorities">
        {PRIORITIES.map(({ key, detail, tone }) => (
          <div className="col-6 col-xl-3" key={key}>
            <article className={`procurement-summary-card card border-0 priority-card-${tone}`}>
              <div className="card-body p-3 p-md-4">
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <span className="small fw-semibold text-secondary">{key}</span>
                  <span className={`priority-dot priority-dot-${tone}`} aria-hidden="true" />
                </div>
                <div className="procurement-summary-value">{loading ? '—' : prioritySummary[key] ?? 0}</div>
                <div className="small text-secondary mt-1">{detail}</div>
              </div>
            </article>
          </div>
        ))}
      </section>

      <section className="procurement-table-card card border-0">
        <div className="card-body p-0">
          <div className="inventory-toolbar d-flex flex-column flex-md-row justify-content-between gap-2 p-4">
            <div>
              <h2 className="h5 fw-bold mb-1">Asset recommendations</h2>
              <p className="small text-secondary mb-0">{recommendations.length} asset(s) assessed · {recommendations.filter((item) => item.priority !== 'Healthy').length} need attention</p>
            </div>
            <span className="small text-secondary align-self-md-center">Demand window: 90 days</span>
          </div>
          <div className="table-responsive">
            <table className="table align-middle mb-0 procurement-table">
              <thead>
                <tr>
                  <th>Priority</th><th>Asset</th><th>Current stock</th><th>90-day demand</th><th>Suggested reorder</th><th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="6" className="text-center text-secondary py-5">Analyzing inventory and utilization…</td></tr>
                ) : recommendations.length === 0 ? (
                  <tr><td colSpan="6" className="text-center text-secondary py-5">No assets are available for analysis yet.</td></tr>
                ) : recommendations.map((item) => (
                  <tr key={item.asset.id}>
                    <td><span className={`priority-badge priority-badge-${item.priority.toLowerCase()}`}>{item.priority}</span></td>
                    <td>
                      <span className="product-id-pill">{item.asset.productId}</span>
                      <div className="fw-semibold mt-2">{item.asset.itemDescription}</div>
                      <div className="small text-secondary">{item.asset.category}</div>
                    </td>
                    <td>
                      <strong>{item.currentStock.availableQuantity}</strong><span className="text-secondary"> / {item.currentStock.totalQuantity} available</span>
                      <div className="small text-secondary">{item.currentStock.condition}</div>
                    </td>
                    <td>
                      <strong>{item.demand.quantityUsed}</strong><span className="text-secondary"> units</span>
                      <div className="small text-secondary">{item.demand.borrowingRecords} borrowing records</div>
                      <div className="small text-secondary">{item.demand.daysOfCover === null ? 'No recent demand' : `${item.demand.daysOfCover} days of cover`}</div>
                    </td>
                    <td><span className={`reorder-quantity ${item.suggestedReorderQuantity > 0 ? 'reorder-needed' : ''}`}>{item.suggestedReorderQuantity} units</span></td>
                    <td className="procurement-reason">{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
