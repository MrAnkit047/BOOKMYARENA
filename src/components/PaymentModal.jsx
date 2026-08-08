import { formatCurrency } from '../utils/format.js';

export default function PaymentModal({ amount, sport, date, timeSlot, mode, onCancel, onConfirm }) {
  return (
    <div className="payment-overlay" role="dialog" aria-modal="true" aria-label="Payment">
      <div className="payment-modal">
        <h3>Complete Payment</h3>
        <p>
          Pay <strong>{formatCurrency(amount)}</strong> for {sport} on {date} ({timeSlot}).
          {mode === 'demo' && ' Demo mode — no real charge.'}
        </p>
        <div className="payment-modal-actions">
          <button type="button" className="secondary-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="primary-btn pay-btn" onClick={onConfirm}>
            {mode === 'demo' ? 'Simulate Payment' : 'Confirm Payment'}
          </button>
        </div>
      </div>
    </div>
  );
}
