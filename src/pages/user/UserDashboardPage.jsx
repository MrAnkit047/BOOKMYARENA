import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessage } from '../../context/MessageContext.jsx';
import { formatCurrency } from '../../utils/format.js';

export default function UserDashboardPage() {
  const { user, userToken } = useAuth();
  const { showMessage } = useMessage();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchBookings = async () => {
    try {
      const response = await fetch('/api/bookings/mine', {
        headers: { Authorization: `Bearer ${userToken}` },
      });

      if (!response.ok) {
        throw new Error('Unable to load your bookings.');
      }

      setBookings(await response.json());
    } catch (error) {
      showMessage(error.message || 'Unable to load bookings.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [userToken]);

  const handleCancelBooking = async (bookingId) => {
    if (window.confirm && !window.confirm('Are you sure you want to cancel this booking?')) {
      return;
    }
    try {
      const response = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${userToken}` },
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to cancel booking.');
      }
      showMessage('Booking cancelled successfully.');
      await fetchBookings();
    } catch (error) {
      showMessage(error.message || 'Unable to cancel booking.', 'error');
    }
  };

  return (
    <section className="section user-dashboard visible">
      <div className="section-heading">
        <p className="eyebrow">MY BOOKINGS</p>
        <h2>Welcome back, {user?.name}</h2>
        <p className="subtext compact">Track your arena reservations and booking history.</p>
      </div>

      <div className="dashboard-card glass-shine">
        <div className="user-dashboard-actions">
          <Link to="/" className="primary-btn">Book New Slot</Link>
        </div>

        {loading ? (
          <p className="empty-state">Loading your bookings...</p>
        ) : bookings.length === 0 ? (
          <div className="empty-state-panel">
            <p className="empty-state">You haven&apos;t made any bookings yet.</p>
            <Link to="/" className="secondary-btn">Browse Arenas</Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="booking-table">
              <thead>
                <tr>
                  <th>Sport</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Duration</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking._id}>
                    <td><strong>{booking.sport}</strong></td>
                    <td>{booking.date}</td>
                    <td>{booking.timeSlot}</td>
                    <td>{booking.duration}</td>
                    <td>{booking.amount ? formatCurrency(booking.amount) : '—'}</td>
                    <td>
                      <span className={`status-pill-table status-${booking.status || 'pending'}`}>
                        {booking.status || 'pending'}
                      </span>
                    </td>
                    <td>
                      {booking.status !== 'cancelled' ? (
                        <button
                          type="button"
                          className="small-btn cancel"
                          onClick={() => handleCancelBooking(booking._id)}
                        >
                          Cancel
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Cancelled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
