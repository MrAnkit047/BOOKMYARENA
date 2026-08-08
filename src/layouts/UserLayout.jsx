import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function UserLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logoutUser } = useAuth();

  const handleLogout = async () => {
    await logoutUser();
    navigate('/login');
  };

  return (
    <div className="app-shell user-shell">
      <div className="ambient-orb ambient-orb-1" aria-hidden="true" />
      <div className="ambient-orb ambient-orb-2" aria-hidden="true" />

      <header className="interface-header user-header">
        <div className="interface-header-inner">
          <Link to="/" className="brand">
            <span className="brand-badge">
              <span className="brand-badge-inner">B</span>
            </span>
            <div className="brand-text">
              <span className="brand-name">BookMyArena</span>
              <span className="brand-tagline">Player Portal</span>
            </div>
          </Link>

          <nav className="interface-nav">
            <Link to="/dashboard" className={`interface-link ${location.pathname === '/dashboard' ? 'active' : ''}`}>
              My Bookings
            </Link>
            <Link to="/" className="interface-link">Book Arena</Link>
          </nav>

          <div className="interface-user">
            <span className="interface-user-name">{user?.name}</span>
            <button type="button" className="secondary-btn" onClick={handleLogout}>Logout</button>
          </div>
        </div>
      </header>

      <main className="main-content view-user">
        <Outlet />
      </main>
    </div>
  );
}
