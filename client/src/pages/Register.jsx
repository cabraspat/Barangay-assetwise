import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const initialForm = { fullName: '', email: '', password: '', contactNumber: '', address: '', role: 'resident' };

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={user.role === 'staff' ? '/dashboard' : '/profile'} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const registeredUser = await register(form);
      navigate(registeredUser.role === 'staff' ? '/dashboard' : '/profile', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page container py-5">
      <section className="auth-card card border-0 mx-auto">
        <div className="card-body p-4 p-md-5">
          <p className="eyebrow mb-2">BARANGAY HULO</p>
          <h1 className="h3 fw-bold mb-2">Create your account</h1>
          <p className="text-secondary mb-4">Register to access Barangay AssetWise.</p>
          {error && <div className="alert alert-danger" role="alert">{error}</div>}
          <form onSubmit={handleSubmit}>
            <label className="form-label" htmlFor="fullName">Full name</label>
            <input id="fullName" className="form-control mb-3" autoComplete="name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            <label className="form-label" htmlFor="register-email">Email address</label>
            <input id="register-email" className="form-control mb-3" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <label className="form-label" htmlFor="register-password">Password</label>
            <input id="register-password" className="form-control mb-3" type="password" autoComplete="new-password" minLength="8" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <label className="form-label" htmlFor="contactNumber">Contact number <span className="text-secondary">(optional)</span></label>
            <input id="contactNumber" className="form-control mb-3" autoComplete="tel" value={form.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} />
            <label className="form-label" htmlFor="address">Address <span className="text-secondary">(optional)</span></label>
            <input id="address" className="form-control mb-3" autoComplete="street-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <label className="form-label" htmlFor="role">Account role</label>
            <select id="role" className="form-select mb-4" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="resident">Resident</option>
              <option value="staff">Staff</option>
            </select>
            <button className="btn btn-primary w-100" disabled={submitting}>{submitting ? 'Creating account…' : 'Create account'}</button>
          </form>
          <p className="text-center text-secondary mt-4 mb-0">Already registered? <Link to="/signin">Sign in</Link></p>
        </div>
      </section>
    </main>
  );
}
