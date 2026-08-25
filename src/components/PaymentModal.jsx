import { useState } from 'react';
import { formatCurrency } from '../utils/format.js';

export default function PaymentModal({ amount, sport, date, timeSlot, mode, onCancel, onConfirm }) {
  const [selectedGateway, setSelectedGateway] = useState(mode || 'esewa');
  const [esewaId, setEsewaId] = useState('');
  const [esewaMpin, setEsewaMpin] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handlePay = async () => {
    setErrorMsg('');
    if (selectedGateway === 'esewa') {
      if (!esewaId.trim()) {
        setErrorMsg('Please enter your 10-digit eSewa ID / Mobile Number.');
        return;
      }
      if (!esewaMpin.trim()) {
        setErrorMsg('Please enter your eSewa MPIN.');
        return;
      }
      if (!/^\d{10}$/.test(esewaId.trim())) {
        setErrorMsg('eSewa ID must be a valid 10-digit mobile number (e.g. 9841234567).');
        return;
      }
    }

    setIsProcessing(true);
    try {
      await onConfirm(selectedGateway, { esewaId: esewaId.trim(), esewaMpin: esewaMpin.trim() });
    } catch (err) {
      setErrorMsg(err.message || 'Payment processing failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="payment-overlay" role="dialog" aria-modal="true" aria-label="Payment">
      <div className="payment-modal glass-shine">
        <div className="section-heading compact-heading" style={{ marginBottom: '16px' }}>
          <p className="eyebrow">SECURE CHECKOUT</p>
          <h3>Complete Arena Booking</h3>
          <p className="subtext compact">
            Paying <strong>{formatCurrency(amount)}</strong> for {sport} on {date} ({timeSlot})
          </p>
        </div>

        <p className="eyebrow" style={{ fontSize: '0.75rem', marginBottom: '8px' }}>
          SELECT PAYMENT METHOD
        </p>

        <div className="payment-gateways">
          <div
            className={`gateway-card esewa ${selectedGateway === 'esewa' ? 'active' : ''}`}
            onClick={() => setSelectedGateway('esewa')}
          >
            <span className="gateway-badge">eSewa</span>
            <span style={{ fontSize: '0.7rem', opacity: 0.7 }}>Mobile Wallet</span>
          </div>

          <div
            className={`gateway-card khalti ${selectedGateway === 'khalti' ? 'active' : ''}`}
            onClick={() => setSelectedGateway('khalti')}
          >
            <span className="gateway-badge">Khalti</span>
            <span style={{ fontSize: '0.7rem', opacity: 0.7 }}>Digital Wallet</span>
          </div>

          <div
            className={`gateway-card demo ${selectedGateway === 'demo' ? 'active' : ''}`}
            onClick={() => setSelectedGateway('demo')}
          >
            <span className="gateway-badge">Demo Mode</span>
            <span style={{ fontSize: '0.7rem', opacity: 0.7 }}>Instant Simulate</span>
          </div>
        </div>

        {selectedGateway === 'esewa' && (
          <div className="otp-box-wrapper" style={{ marginBottom: '16px', background: 'rgba(96, 187, 70, 0.08)', borderColor: 'rgba(96, 187, 70, 0.3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#60bb46', fontWeight: '700', fontSize: '0.9rem' }}>
              <span>🟢 eSewa Mobile Wallet Checkout</span>
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              eSewa ID / Mobile Number
              <input
                type="text"
                placeholder="9841234567"
                value={esewaId}
                onChange={(e) => setEsewaId(e.target.value)}
                style={{ padding: '10px 14px', borderRadius: '8px' }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              eSewa MPIN / Password
              <input
                type="password"
                placeholder="••••"
                maxLength={6}
                value={esewaMpin}
                onChange={(e) => setEsewaMpin(e.target.value)}
                style={{ padding: '10px 14px', borderRadius: '8px' }}
              />
            </label>
          </div>
        )}

        {selectedGateway === 'khalti' && (
          <div className="gateway-instructions">
            <p style={{ margin: 0 }}>
              🟣 <strong>Khalti Wallet:</strong> Instant wallet verification for <strong>{formatCurrency(amount)}</strong>.
            </p>
          </div>
        )}

        {selectedGateway === 'demo' && (
          <div className="gateway-instructions">
            <p style={{ margin: 0 }}>
              ⚡ <strong>Simulated Mode:</strong> One-click instant verification for testing without actual charges.
            </p>
          </div>
        )}

        {errorMsg && <p className="form-message error" style={{ margin: '0 0 16px' }}>{errorMsg}</p>}

        <div className="payment-modal-actions">
          <button type="button" className="secondary-btn" onClick={onCancel} disabled={isProcessing}>
            Cancel
          </button>
          <button
            type="button"
            className="primary-btn pay-btn"
            onClick={handlePay}
            disabled={isProcessing}
            style={selectedGateway === 'esewa' ? { background: '#60bb46', borderColor: '#4fa337' } : {}}
          >
            {isProcessing ? 'Verifying eSewa Payment...' : `Pay ${formatCurrency(amount)} via ${selectedGateway.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
}
