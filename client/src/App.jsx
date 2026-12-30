import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Profile from './pages/Profile';
import Register from './pages/Register';
import SignIn from './pages/SignIn';
import AssetAcquisition from './pages/AssetAcquisition';
import InventoryUtilization from './pages/InventoryUtilization';
import Procurement from './pages/Procurement';
import Dashboard from './pages/Dashboard';
import StaffRoute from './components/StaffRoute';
import FacilitiesReservations from './pages/FacilitiesReservations';

function AppHeader() {
  const { user, loading, logout, isStaff } = useAuth();
  const navigate = useNavigate();

  function handleSignOut() {
    logout();
    navigate('/signin', { replace: true });
  }

  return (
    <nav className="navbar navbar-dark app-navbar">
      <div className="container">
        <a className="navbar-brand fw-semibold" href="/">Barangay AssetWise</a>
        <div className="d-flex align-items-center gap-3">
          {!loading && user && (
            <div className="account-chip d-flex align-items-center gap-2">
              {isStaff && <NavLink className="nav-link asset-nav-link" to="/dashboard">Dashboard</NavLink>}
              <NavLink className="nav-link asset-nav-link" to="/inventory/utilization">Monitoring</NavLink>
              {isStaff && <NavLink className="nav-link asset-nav-link" to="/facilities">Facilities</NavLink>}
              <NavLink className="nav-link asset-nav-link" to="/assets/acquisition">Assets</NavLink>
              <NavLink className="profile-nav-link d-flex align-items-center gap-2" to="/profile" aria-label="Open your profile">
                <span className="account-name">{user.fullName}</span>
                <span className="badge rounded-pill account-role text-capitalize">{user.role}</span>
              </NavLink>
              <button className="btn btn-sm btn-light" onClick={handleSignOut}>Sign out</button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

function App() {
  const { user, loading } = useAuth();
  return (
    <main className="app-shell min-vh-100">
      <AppHeader />
      <Routes>
        <Route path="/" element={<Navigate to={loading ? '/signin' : user ? user.role === 'staff' ? '/dashboard' : '/profile' : '/signin'} replace />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/assets/acquisition" element={<ProtectedRoute><AssetAcquisition /></ProtectedRoute>} />
        <Route path="/inventory/utilization" element={<ProtectedRoute><InventoryUtilization /></ProtectedRoute>} />
        <Route path="/procurement" element={<StaffRoute><Procurement /></StaffRoute>} />
        <Route path="/dashboard" element={<StaffRoute><Dashboard /></StaffRoute>} />
        <Route path="/facilities" element={<StaffRoute><FacilitiesReservations /></StaffRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
  );
}

export default App;
