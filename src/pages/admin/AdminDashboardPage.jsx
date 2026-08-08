import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessage } from '../../context/MessageContext.jsx';
import { formatCurrency } from '../../utils/format.js';

export default function AdminDashboardPage() {
  const { adminToken } = useAuth();
  const { message, messageType, showMessage } = useMessage();
  const [bookings, setBookings] = useState([]);
  const [adminSummary, setAdminSummary] = useState({
    totalBookings: 0,
    uniqueSports: 0,
    topSport: 'N/A',
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    try {
      const [bookingsResponse, summaryResponse] = await Promise.all([
        fetch('/api/bookings', { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch('/api/admin/summary', { headers: { Authorization: `Bearer ${adminToken}` } }),
      ]);

      if (!bookingsResponse.ok || !summaryResponse.ok) {
        throw new Error('Unable to load admin dashboard.');
      }

      setBookings(await bookingsResponse.json());
      setAdminSummary(await summaryResponse.json());
    } catch (error) {
      showMessage(error.message || 'Dashboard data is not available right now.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [adminToken]);

  const updateBookingStatus = async (bookingId, status) => {
    try {
      const response = await fetch(`/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Unable to update booking status.');
      }

      await fetchDashboardData();
      showMessage(`Booking marked as ${status}.`);
    } catch (error) {
      showMessage(error.message || 'Unable to update booking status.', 'error');
    }
  };

  const deleteBooking = async (bookingId) => {
    try {
      const response = await fetch(`/api/bookings/${bookingId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Unable to delete booking.');
      }

      await fetchDashboardData();
      showMessage('Booking deleted successfully.');
    } catch (error) {
      showMessage(error.message || 'Unable to delete booking.', 'error');
    }
  };

  const filteredBookings = bookings.filter((booking) => {
    const matchesQuery = !searchQuery ||
      booking.customerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      booking.phone?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      booking.sport?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || booking.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  if (loading) {
    return <p className="empty-state">Loading admin dashboard...</p>;
  }

  return (
    <section className="section admin-shell visible">
      <div className="section-heading">
        <p className="eyebrow">ADMIN DASHBOARD</p>
        <h2>Booking operations and analytics</h2>
      </div>

      <div className="admin-stat-grid">
        <div className="admin-stat-card glass-shine">
          <span>Total Bookings</span>
          <strong>{adminSummary.totalBookings}</strong>
        </div>
        <div className="admin-stat-card glass-shine">
          <span>Sports Covered</span>
          <strong>{adminSummary.uniqueSports}</strong>
        </div>
        <div className="admin-stat-card glass-shine">
          <span>Top Sport</span>
          <strong>{adminSummary.topSport}</strong>
        </div>
      </div>

      <div className="dashboard-card admin-table-card glass-shine">
        <div className="section-heading compact-heading">
          <p className="eyebrow">RECENT RECORDS</p>
          <h2>Latest arena bookings</h2>
        </div>

        <div className="admin-toolbar">
          <input
            className="search-input"
            placeholder="Search by customer, phone or sport"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
          <select
            className="status-select"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="booking-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Sport</th>
                <th>Date</th>
                <th>Time</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredBookings.length > 0 ? (
                filteredBookings.map((booking) => (
                  <tr key={booking._id || `${booking.phone}${booking.date}`}>
                    <td>{booking.customerName}</td>
                    <td>{booking.sport}</td>
                    <td>{booking.date}</td>
                    <td>{booking.timeSlot}</td>
                    <td>{booking.amount ? formatCurrency(booking.amount) : '—'}</td>
                    <td>
                      <span className={`status-pill-table status-${booking.paymentStatus || 'pending'}`}>
                        {booking.paymentStatus || 'pending'}
                      </span>
                    </td>
                    <td>
                      <span className={`status-pill-table status-${booking.status || 'pending'}`}>
                        {booking.status || 'pending'}
                      </span>
                    </td>
                    <td>
                      <div className="status-actions">
                        <button type="button" className="small-btn approve" onClick={() => updateBookingStatus(booking._id, 'approved')}>Approve</button>
                        <button type="button" className="small-btn cancel" onClick={() => updateBookingStatus(booking._id, 'cancelled')}>Cancel</button>
                        <button type="button" className="small-btn delete" onClick={() => deleteBooking(booking._id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="empty-state">No bookings match your filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {message ? <p className={`form-message ${messageType}`}>{message}</p> : null}
    </section>
  );
}
