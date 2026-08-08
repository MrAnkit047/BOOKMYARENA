import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdminAuthenticated, logoutAdmin } = useAuth();

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/admin/login');
  };

  return (
    <div className="app-shell admin-shell-layout">
      <div className="ambient-orb ambient-orb-1" aria-hidden="true" />
      <div className="ambient-orb ambient-orb-3" aria-hidden="true" />

      <header className="interface-header admin-header">
        <div className="interface-header-inner">
          <Link to="/admin" className="brand">
            <span className="brand-badge admin-badge">
              <span className="brand-badge-inner">A</span>
            </span>
            <div className="brand-text">
              <span className="brand-name">BookMyArena</span>
              <span className="brand-tagline">Admin Console</span>
            </div>
          </Link>

          {isAdminAuthenticated && (
            <>
              <nav className="interface-nav">
                <Link to="/admin" className={`interface-link ${location.pathname === '/admin' ? 'active' : ''}`}>
                  Dashboard
                </Link>
                <Link to="/" className="interface-link">Public Site</Link>
              </nav>

              <div className="interface-user">
                <span className="interface-user-name">Administrator</span>
                <button type="button" className="secondary-btn" onClick={handleLogout}>Logout</button>
              </div>
            </>
          )}
        </div>
      </header>

      <main className="main-content view-admin">
        <Outlet />
      </main>
    </div>
  );
}
