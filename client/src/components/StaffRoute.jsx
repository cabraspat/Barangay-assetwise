import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function StaffRoute({ children }) {
  const { user, loading, isStaff } = useAuth();
  const location = useLocation();

  if (loading) return <div className="container py-5 text-center text-secondary">Restoring your session…</div>;
  if (!user) return <Navigate to="/signin" replace state={{ from: location }} />;
  if (!isStaff) return <Navigate to="/inventory/utilization" replace />;
  return children;
}
