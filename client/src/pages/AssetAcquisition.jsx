import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const CATEGORIES = [
  'Chairs & Tables',
  'Tents & Canopies',
  'Audio/Visual',
  'Tools & Appliances',
  'Other',
];

function localDateString() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

const initialForm = {
  productId: '', itemDescription: '', category: '', quantity: '1', acquisitionDate: localDateString(),
};

export default function AssetAcquisition() {
  const { isStaff } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [assets, setAssets] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      const query = new URLSearchParams();
      if (search.trim()) query.set('search', search.trim());
      if (categoryFilter) query.set('category', categoryFilter);
      apiRequest(`/api/assets${query.size ? `?${query.toString()}` : ''}`)
        .then(({ assets: currentAssets }) => {
          if (!active) return;
          setAssets(currentAssets);
          setError('');
        })
        .catch((requestError) => {
          if (active) setError(requestError.message || 'Unable to load assets.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, categoryFilter]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const result = await apiRequest('/api/assets', {
        method: 'POST',
        body: JSON.stringify({ ...form, quantity: Number(form.quantity) }),
      });
      setSuccess(result.message || 'Asset acquisition recorded.');
      setForm({ ...initialForm, acquisitionDate: localDateString() });
      const query = new URLSearchParams();
      if (search.trim()) query.set('search', search.trim());
      if (categoryFilter) query.set('category', categoryFilter);
      const { assets: currentAssets } = await apiRequest(`/api/assets${query.size ? `?${query.toString()}` : ''}`);
      setAssets(currentAssets);
    } catch (requestError) {
      setError(requestError.message || 'Unable to record this acquisition.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container py-4 py-lg-5">
      <div className="page-heading mb-4">
        <div>
          <p className="eyebrow mb-2">BARANGAY HULO · INVENTORY</p>
          <h1 className="h2 fw-bold mb-1">Asset Acquisition</h1>
          <p className="text-secondary mb-0">Record new equipment and keep available stock up to date.</p>
        </div>
        <span className="asset-count badge rounded-pill">{assets.length} {assets.length === 1 ? 'item' : 'items'}</span>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {success && <div className="alert alert-success" role="status">{success}</div>}

      {isStaff && (
        <section className="acquisition-card card border-0 mb-4">
          <div className="card-body p-4 p-lg-5">
            <div className="row g-4 align-items-stretch">
              <div className="col-lg-8">
                <h2 className="h5 fw-bold mb-1">Record an acquisition</h2>
                <p className="text-secondary small mb-4">Existing product IDs will increase both total and available quantity.</p>
                <form onSubmit={handleSubmit}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label" htmlFor="productId">Product ID / Item No.</label>
                      <input className="form-control" id="productId" name="productId" placeholder="e.g. EQ-001" required maxLength="40" value={form.productId} onChange={updateField} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" htmlFor="itemDescription">Item description</label>
                      <input className="form-control" id="itemDescription" name="itemDescription" placeholder="e.g. Folding monobloc chair" required maxLength="200" value={form.itemDescription} onChange={updateField} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" htmlFor="category">Category</label>
                      <select className="form-select" id="category" name="category" required value={form.category} onChange={updateField}>
                        <option value="" disabled>Select a category</option>
                        {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" htmlFor="quantity">Quantity acquired</label>
                      <input className="form-control" id="quantity" name="quantity" type="number" min="1" step="1" required value={form.quantity} onChange={updateField} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" htmlFor="acquisitionDate">Acquisition date</label>
                      <input className="form-control" id="acquisitionDate" name="acquisitionDate" type="date" required value={form.acquisitionDate} onChange={updateField} />
                    </div>
                  </div>
                  <button className="btn btn-primary mt-4 px-4" disabled={submitting}>
                    {submitting ? 'Saving acquisition…' : 'Save acquisition'}
                  </button>
                </form>
              </div>
              <div className="col-lg-4">
                <div className="qr-preview h-100 d-flex flex-column align-items-center justify-content-center text-center p-3">
                  <span className="small text-secondary fw-semibold mb-3">PRODUCT ID QR PREVIEW</span>
                  <div className="qr-paper p-3">
                    <QRCodeSVG value={form.productId.trim() || 'EQ-001'} size={132} level="M" includeMargin />
                  </div>
                  <span className="qr-product-id mt-3">{form.productId.trim().toUpperCase() || 'EQ-001'}</span>
                  <span className="small text-secondary mt-1">QR encodes this product ID</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {!isStaff && (
        <div className="alert alert-info border-0 mb-4">You can view the barangay inventory. Staff accounts can record acquisitions.</div>
      )}

      <section className="inventory-card card border-0">
        <div className="card-body p-0">
          <div className="inventory-toolbar d-flex flex-column flex-md-row justify-content-between gap-3 p-4">
            <div>
              <h2 className="h5 fw-bold mb-1">Recent assets</h2>
              <p className="text-secondary small mb-0">Latest acquisitions in the Barangay Hulo inventory.</p>
            </div>
            <div className="d-flex flex-column flex-sm-row gap-2 inventory-filters">
              <input className="form-control" aria-label="Search assets" placeholder="Search ID or description" value={search} onChange={(e) => setSearch(e.target.value)} />
              <select className="form-select" aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="">All categories</option>
                {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table align-middle mb-0 asset-table">
              <thead>
                <tr><th>Product ID</th><th>Item description</th><th>Category</th><th>Available</th><th>Total</th><th>Condition</th><th>Acquired</th></tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="7" className="text-center text-secondary py-5">Loading inventory…</td></tr>
                ) : assets.length === 0 ? (
                  <tr><td colSpan="7" className="text-center text-secondary py-5">No assets match your search.</td></tr>
                ) : assets.map((asset) => (
                  <tr key={asset._id}>
                    <td><span className="product-id-pill">{asset.productId}</span></td>
                    <td className="fw-semibold">{asset.itemDescription}</td>
                    <td>{asset.category}</td>
                    <td>{asset.availableQuantity}</td>
                    <td>{asset.totalQuantity}</td>
                    <td><span className={`condition-pill condition-${asset.condition.toLowerCase().replaceAll(' ', '-')}`}>{asset.condition}</span></td>
                    <td>{new Date(asset.acquisitionDate).toLocaleDateString()}</td>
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
