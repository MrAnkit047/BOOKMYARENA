import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessage } from '../../context/MessageContext.jsx';

export default function UserRegisterPage() {
  const navigate = useNavigate();
  const { loginUser } = useAuth();
  const { message, messageType, showMessage } = useMessage();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
  });

  // OTP Verification state
  const [codeSent, setCodeSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSendOtp = async (event) => {
    if (event && event.preventDefault) event.preventDefault();

    if (!form.name.trim() || !form.email.trim() || !form.phone.trim() || !form.password) {
      showMessage('Please fill in your name, Gmail address, phone number, and password.', 'error');
      return;
    }

    if (!form.email.includes('@')) {
      showMessage('Please enter a valid Gmail / Email address.', 'error');
      return;
    }

    if (form.password.length < 6) {
      showMessage('Password must be at least 6 characters long.', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: form.email.trim(), channel: 'email', purpose: 'register' }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to send verification code.');
      }

      setCodeSent(true);
      setOtpCode('');
      setResendCooldown(60);

      const timer = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      showMessage(result.message || `Verification code sent to your Gmail (${form.email})! Please check your inbox.`);
    } catch (error) {
      showMessage(error.message || 'Unable to send verification code to Gmail.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyAndRegister = async (event) => {
    if (event && event.preventDefault) event.preventDefault();

    if (!otpCode.trim() || otpCode.trim().length !== 6) {
      showMessage('Please enter the 6-digit verification code sent to your Gmail.', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          code: otpCode.trim(),
          otpIdentifier: form.email.trim(),
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Registration failed.');
      }

      loginUser(result.token, result.user);
      showMessage('Account created and verified successfully via Gmail!');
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
          <p className="subtext compact">Register with valid Gmail & phone to reserve arenas.</p>
        </div>

        <form
          className="booking-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (codeSent) {
              handleVerifyAndRegister(e);
            } else {
              handleSendOtp(e);
            }
          }}
        >
          <label>
            Full Name
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Your full name"
              required
              readOnly={codeSent}
            />
          </label>

          <label>
            Gmail / Email Address
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="you@gmail.com"
              required
              readOnly={codeSent}
            />
          </label>

          <label>
            Mobile Phone Number
            <input
              name="phone"
              type="tel"
              value={form.phone}
              onChange={handleChange}
              placeholder="9841234567"
              required
              readOnly={codeSent}
            />
          </label>

          <label>
            Password
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              minLength={6}
              placeholder="••••••••"
              required
              readOnly={codeSent}
            />
          </label>

          {codeSent && (
            <div className="full-width otp-box-wrapper" style={{ marginTop: '14px', background: 'rgba(0, 212, 170, 0.06)', borderColor: 'rgba(0, 212, 170, 0.25)', padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#00d4aa', fontWeight: '700', fontSize: '0.92rem' }}>
                  📬 Real Gmail OTP Sent
                </span>
                {resendCooldown > 0 ? (
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Resend in {resendCooldown}s
                  </span>
                ) : (
                  <button
                    type="button"
                    className="small-btn approve"
                    onClick={handleSendOtp}
                    disabled={isSubmitting}
                  >
                    Resend Code
                  </button>
                )}
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                We sent a 6-digit verification code to <strong>{form.email}</strong>. Open your Gmail inbox (or Spam folder) and type the code below to complete registration:
              </p>
              <label style={{ display: 'block' }}>
                Enter 6-Digit Code from Gmail
                <input
                  type="text"
                  className="otp-input-field"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • •"
                  required
                  autoFocus
                  style={{ letterSpacing: '6px', textAlign: 'center', fontSize: '1.3rem', fontWeight: '700' }}
                />
              </label>
            </div>
          )}

          {!codeSent ? (
            <button className="primary-btn full-width" type="submit" disabled={isSubmitting} style={{ marginTop: '16px' }}>
              {isSubmitting ? 'Sending Code to Gmail...' : 'Send Verification OTP to Gmail'}
            </button>
          ) : (
            <div className="full-width" style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
              <button
                type="button"
                className="secondary-btn"
                style={{ flex: 1 }}
                onClick={() => setCodeSent(false)}
              >
                Change Details
              </button>
              <button
                type="button"
                className="primary-btn"
                style={{ flex: 2 }}
                onClick={handleVerifyAndRegister}
                disabled={isSubmitting || otpCode.trim().length !== 6}
              >
                {isSubmitting ? 'Verifying...' : 'Verify Gmail OTP & Register'}
              </button>
            </div>
          )}
        </form>

        {message ? <p className={`form-message ${messageType}`} style={{ marginTop: '16px' }}>{message}</p> : null}

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </section>
  );
}
