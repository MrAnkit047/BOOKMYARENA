import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessage } from '../../context/MessageContext.jsx';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginAdmin } = useAuth();
  const { showMessage } = useMessage();
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Admin login failed.');
      }

      loginAdmin(result.token);
      showMessage('Admin logged in successfully.');
      navigate(location.state?.from || '/admin', { replace: true });
    } catch (error) {
      showMessage(error.message || 'Admin login failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="section auth-section visible">
      <div className="dashboard-card auth-card admin-auth-card glass-shine">
        <div className="section-heading compact-heading">
          <p className="eyebrow">ADMIN ACCESS</p>
          <h2>Securely manage bookings</h2>
          <p className="subtext compact">Sign in to the admin console to manage arena operations.</p>
        </div>

        <form className="booking-form" onSubmit={handleSubmit}>
          <label>
            Admin Email
            <input
              type="email"
              value={credentials.email}
              onChange={(event) => setCredentials((current) => ({ ...current, email: event.target.value }))}
              required
            />
          </label>
          <label>
            Admin Password
            <input
              type="password"
              value={credentials.password}
              onChange={(event) => setCredentials((current) => ({ ...current, password: event.target.value }))}
              required
            />
          </label>
          <button className="primary-btn full-width" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Checking access...' : 'Login to Admin'}
          </button>
        </form>
      </div>
    </section>
  );
}
