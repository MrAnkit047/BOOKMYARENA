import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ type = 'user' }) {
  const { isUserAuthenticated, isAdminAuthenticated } = useAuth();
  const location = useLocation();

  if (type === 'admin') {
    if (!isAdminAuthenticated) {
      return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
    }
    return <Outlet />;
  }

  if (!isUserAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
