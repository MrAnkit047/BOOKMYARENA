import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ type = 'user' }) {
  const { isUserAuthenticated, isAdminAuthenticated, userLoading } = useAuth();
  const location = useLocation();

  if (type === 'admin') {
    if (!isAdminAuthenticated) {
      return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
    }
    return <Outlet />;
  }

  if (userLoading) {
    return <p className="empty-state" style={{ padding: '60px', textAlign: 'center' }}>Loading user session...</p>;
  }

  if (!isUserAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
