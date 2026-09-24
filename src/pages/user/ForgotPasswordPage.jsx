import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessage } from '../../context/MessageContext.jsx';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { loginUser } = useAuth();
  const { message, messageType, showMessage } = useMessage();

  const [email, setEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const handleSendCode = async (event) => {
    if (event && event.preventDefault) event.preventDefault();

    if (!email.trim() || !email.includes('@')) {
      showMessage('Please enter a valid registered Gmail address.', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/forgot-password/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to send password reset code.');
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

      showMessage(result.message || `Password reset code sent to your Gmail (${email}).`);
    } catch (error) {
      showMessage(error.message || 'Unable to send password reset code.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (event) => {
    if (event && event.preventDefault) event.preventDefault();

    if (!otpCode.trim() || otpCode.trim().length !== 6) {
      showMessage('Please enter the 6-digit verification code from your Gmail.', 'error');
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      showMessage('New password must be at least 6 characters long.', 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      showMessage('Passwords do not match. Please verify both passwords.', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code: otpCode.trim(),
          newPassword,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to reset password.');
      }

      if (result.token && result.user) {
        loginUser(result.token, result.user);
        showMessage('Password changed successfully! Welcome back.');
        navigate('/dashboard', { replace: true });
      } else {
        showMessage('Password changed successfully! Please log in.');
        navigate('/login', { replace: true });
      }
    } catch (error) {
      showMessage(error.message || 'Failed to reset password.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="section auth-section visible">
      <div className="dashboard-card auth-card glass-shine">
        <div className="section-heading compact-heading">
          <p className="eyebrow">ACCOUNT RECOVERY</p>
          <h2>Reset Your Password</h2>
          <p className="subtext compact">
            Verify your identity via real Gmail OTP code to set a new password.
          </p>
        </div>

        {!codeSent ? (
          <form className="booking-form" onSubmit={handleSendCode}>
            <label className="full-width">
              Registered Gmail Address
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                required
                autoFocus
              />
            </label>

            <button
              className="primary-btn full-width"
              type="submit"
              disabled={isSubmitting}
              style={{ marginTop: '8px' }}
            >
              {isSubmitting ? 'Sending Code to Gmail...' : 'Send Reset Code to Gmail'}
            </button>
          </form>
        ) : (
          <form className="booking-form" onSubmit={handleResetPassword}>
            <div className="full-width otp-box-wrapper" style={{ background: 'rgba(0, 212, 170, 0.06)', borderColor: 'rgba(0, 212, 170, 0.25)', padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#00d4aa', fontWeight: '700', fontSize: '0.92rem' }}>
                  📬 Gmail Reset OTP Sent
                </span>
                {resendCooldown > 0 ? (
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Resend in {resendCooldown}s
                  </span>
                ) : (
                  <button
                    type="button"
                    className="small-btn approve"
                    onClick={handleSendCode}
                    disabled={isSubmitting}
                  >
                    Resend Code
                  </button>
                )}
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                A 6-digit code has been sent to <strong>{email}</strong>. Check your Gmail inbox (or Spam folder):
              </p>
              <label style={{ display: 'block' }}>
                Enter 6-Digit OTP Code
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

            <label className="full-width" style={{ marginTop: '8px' }}>
              New Password
              <input
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={6}
                placeholder="At least 6 characters"
                required
              />
            </label>

            <label className="full-width">
              Confirm New Password
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={6}
                placeholder="Re-enter your new password"
                required
              />
            </label>

            <div className="full-width" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <input
                type="checkbox"
                id="showPass"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                style={{ width: 'auto', margin: 0, cursor: 'pointer' }}
              />
              <label htmlFor="showPass" style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                Show password characters
              </label>
            </div>

            <div className="full-width" style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
              <button
                type="button"
                className="secondary-btn"
                style={{ flex: 1 }}
                onClick={() => setCodeSent(false)}
              >
                Change Email
              </button>
              <button
                type="submit"
                className="primary-btn"
                style={{ flex: 2 }}
                disabled={isSubmitting || otpCode.trim().length !== 6 || newPassword.length < 6}
              >
                {isSubmitting ? 'Updating Password...' : 'Reset & Save Password'}
              </button>
            </div>
          </form>
        )}

        {message ? <p className={`form-message ${messageType}`} style={{ marginTop: '16px' }}>{message}</p> : null}

        <p className="auth-switch">
          Remember your password? <Link to="/login">Back to Sign In</Link>
        </p>
      </div>
    </section>
  );
}
