import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessage } from '../../context/MessageContext.jsx';

export default function UserRegisterPage() {
  const navigate = useNavigate();
  const { loginUser } = useAuth();
  const { showMessage } = useMessage();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Registration failed.');
      }

      loginUser(result.token, result.user);
      showMessage('Account created successfully!');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      showMessage(error.message || 'Registration failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="section auth-section visible">
      <div className="dashboard-card auth-card glass-shine">
        <div className="section-heading compact-heading">
          <p className="eyebrow">CREATE ACCOUNT</p>
          <h2>Join BookMyArena</h2>
          <p className="subtext compact">Register to manage your arena bookings in one place.</p>
        </div>

        <form className="booking-form" onSubmit={handleSubmit}>
          <label>
            Full Name
            <input name="name" value={form.name} onChange={handleChange} placeholder="Your full name" required />
          </label>
          <label>
            Email
            <input name="email" type="email" value={form.email} onChange={handleChange} placeholder="you@example.com" required />
          </label>
          <label>
            Phone Number
            <input name="phone" type="tel" value={form.phone} onChange={handleChange} placeholder="98XXXXXXXX" required />
          </label>
          <label>
            Password
            <input name="password" type="password" value={form.password} onChange={handleChange} minLength={6} required />
          </label>
          <button className="primary-btn full-width" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </section>
  );
}
