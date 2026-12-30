import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function SignIn() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={user.role === 'staff' ? '/dashboard' : '/profile'} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const signedInUser = await login(form);
      navigate(location.state?.from?.pathname || (signedInUser.role === 'staff' ? '/dashboard' : '/profile'), { replace: true });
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
          <h1 className="h3 fw-bold mb-2">Welcome back</h1>
          <p className="text-secondary mb-4">Sign in to continue to AssetWise.</p>
          {error && <div className="alert alert-danger" role="alert">{error}</div>}
          <form onSubmit={handleSubmit}>
            <label className="form-label" htmlFor="signin-email">Email address</label>
            <input id="signin-email" className="form-control mb-3" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <label className="form-label" htmlFor="signin-password">Password</label>
            <input id="signin-password" className="form-control mb-4" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button className="btn btn-primary w-100" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</button>
          </form>
          <p className="text-center text-secondary mt-4 mb-0">New to AssetWise? <Link to="/register">Create an account</Link></p>
        </div>
      </section>
    </main>
  );
}
