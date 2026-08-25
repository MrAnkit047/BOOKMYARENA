import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessage } from '../../context/MessageContext.jsx';

export default function UserLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginUser } = useAuth();
  const { showMessage } = useMessage();
  const [loginMode, setLoginMode] = useState('password'); // 'password' | 'otp'
  
  // Password credentials
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  
  // OTP states
  const [otpChannel, setOtpChannel] = useState('mobile'); // 'mobile' | 'email'
  const [identifier, setIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [demoCode, setDemoCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePasswordLogin = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Login failed.');
      }

      loginUser(result.token, result.user);
      showMessage('Welcome back!');
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (error) {
      showMessage(error.message || 'Login failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async (event) => {
    event.preventDefault();
    if (!identifier.trim()) {
      showMessage(`Please enter your ${otpChannel === 'mobile' ? 'mobile number' : 'email address'}.`, 'error');
      return;
    }
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), channel: otpChannel }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to send code.');
      }

      setCodeSent(true);
      if (result.code) {
        setDemoCode(result.code);
        setOtpCode(result.code);
      }
      showMessage(result.message || `Verification code sent via ${otpChannel}!`);
    } catch (error) {
      showMessage(error.message || 'Unable to send verification code.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    if (!otpCode.trim()) {
      showMessage('Please enter the 6-digit verification code.', 'error');
      return;
    }
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), code: otpCode.trim() }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Verification failed.');
      }

      loginUser(result.token, result.user);
      showMessage('Welcome back! Authenticated via verification code.');
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (error) {
      showMessage(error.message || 'Verification code failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="section auth-section visible">
      <div className="dashboard-card auth-card glass-shine">
        <div className="section-heading compact-heading">
          <p className="eyebrow">USER LOGIN</p>
          <h2>Access your booking dashboard</h2>
          <p className="subtext compact">Sign in to view active arena bookings or reserve a court.</p>
        </div>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            className={`auth-tab ${loginMode === 'password' ? 'active' : ''}`}
            onClick={() => setLoginMode('password')}
          >
            Password Login
          </button>
          <button
            type="button"
            className={`auth-tab ${loginMode === 'otp' ? 'active' : ''}`}
            onClick={() => setLoginMode('otp')}
          >
            Gmail OTP Code
          </button>
        </div>

        {loginMode === 'password' ? (
          <form className="booking-form" onSubmit={handlePasswordLogin}>
            <label className="full-width">
              Email Address
              <input
                type="email"
                value={credentials.email}
                onChange={(event) => setCredentials((current) => ({ ...current, email: event.target.value }))}
                placeholder="you@example.com"
                required
              />
            </label>
            <label className="full-width">
              Password
              <input
                type="password"
                value={credentials.password}
                onChange={(event) => setCredentials((current) => ({ ...current, password: event.target.value }))}
                required
              />
            </label>
            <button className="primary-btn full-width" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form className="booking-form" onSubmit={codeSent ? handleVerifyOtp : handleSendOtp}>
            <label className="full-width">
              Gmail / Email Address
              <input
                type="email"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setCodeSent(false);
                }}
                placeholder="you@gmail.com"
                required
                disabled={codeSent}
              />
            </label>

            {codeSent && (
              <div className="full-width otp-box-wrapper">
                {demoCode && (
                  <div className="otp-banner">
                    <span>Demo Gmail OTP Code:</span>
                    <strong>{demoCode}</strong>
                  </div>
                )}
                <label>
                  Enter 6-Digit Verification Code sent to {identifier}
                  <input
                    type="text"
                    className="otp-input-field"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    required
                  />
                </label>
              </div>
            )}

            {!codeSent ? (
              <button className="primary-btn full-width" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Sending Code to Gmail...' : 'Send Login OTP to Gmail'}
              </button>
            ) : (
              <div className="full-width" style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ flex: 1 }}
                  onClick={() => setCodeSent(false)}
                >
                  Change Email
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ flex: 2 }}
                  onClick={handleVerifyOtp}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Verifying...' : 'Verify Gmail OTP & Sign In'}
                </button>
              </div>
            )}
          </form>
        )}

        {message ? <p className={`form-message ${messageType}`} style={{ marginTop: '16px' }}>{message}</p> : null}

        <p className="auth-switch">
          Don&apos;t have an account? <Link to="/register">Create one</Link>
        </p>
      </div>
    </section>
  );
}
