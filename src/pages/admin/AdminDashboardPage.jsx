import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessage } from '../../context/MessageContext.jsx';
import { formatCurrency } from '../../utils/format.js';

export default function AdminDashboardPage() {
  const { adminToken } = useAuth();
  const { message, messageType, showMessage } = useMessage();
  const [activeTab, setActiveTab] = useState('bookings'); // 'bookings' | 'arenas' | 'contacts'
  const [bookings, setBookings] = useState([]);
  const [arenas, setArenas] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [adminSummary, setAdminSummary] = useState({
    totalBookings: 0,
    uniqueSports: 0,
    topSport: 'N/A',
    totalContacts: 0,
    unreadContacts: 0,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  // Arena modal states
  const [showArenaModal, setShowArenaModal] = useState(false);
  const [editingArena, setEditingArena] = useState(null);
  const [arenaForm, setArenaForm] = useState({ name: '', rate: '', description: '', icon: '⚽' });

  const fetchDashboardData = async () => {
    try {
      const [bookingsResponse, summaryResponse, arenasResponse, contactsResponse] = await Promise.all([
        fetch('/api/bookings', { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch('/api/admin/summary', { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch('/api/sports'),
        fetch('/api/admin/contacts', { headers: { Authorization: `Bearer ${adminToken}` } }),
      ]);

      if (!bookingsResponse.ok || !summaryResponse.ok) {
        throw new Error('Unable to load admin dashboard.');
      }

      setBookings(await bookingsResponse.json());
      setAdminSummary(await summaryResponse.json());
      if (arenasResponse.ok) {
        setArenas(await arenasResponse.json());
      }
      if (contactsResponse.ok) {
        setContacts(await contactsResponse.json());
      }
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

  const handleSaveArena = async (e) => {
    e.preventDefault();
    try {
      const isEdit = Boolean(editingArena?._id);
      const url = isEdit ? `/api/admin/arenas/${editingArena._id}` : '/api/admin/arenas';
      const method = isEdit ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(arenaForm),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Unable to save arena.');
      }

      setShowArenaModal(false);
      setEditingArena(null);
      setArenaForm({ name: '', rate: '', description: '', icon: '⚽' });
      await fetchDashboardData();
      showMessage(isEdit ? 'Arena updated successfully!' : 'New Arena created successfully!');
    } catch (error) {
      showMessage(error.message || 'Unable to save arena.', 'error');
    }
  };

  const toggleArenaAvailability = async (arena) => {
    try {
      const nextAvailable = !arena.isAvailable;
      const response = await fetch(`/api/admin/arenas/${arena._id}/availability`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          isAvailable: nextAvailable,
          availability: nextAvailable ? 'Available Now' : 'Currently Unavailable',
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Unable to toggle availability.');
      }

      await fetchDashboardData();
      showMessage(`${arena.name} marked as ${nextAvailable ? 'Available' : 'Currently Unavailable'}.`);
    } catch (error) {
      showMessage(error.message || 'Unable to toggle availability.', 'error');
    }
  };

  const deleteArena = async (arena) => {
    if (window.confirm && !window.confirm(`Are you sure you want to remove ${arena.name}?`)) {
      return;
    }
    try {
      const response = await fetch(`/api/admin/arenas/${arena._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Unable to delete arena.');
      }

      await fetchDashboardData();
      showMessage(`${arena.name} removed successfully.`);
    } catch (error) {
      showMessage(error.message || 'Unable to delete arena.', 'error');
    }
  };

  const updateContactStatus = async (contactId, status) => {
    try {
      const response = await fetch(`/api/admin/contacts/${contactId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Unable to update contact status.');
      }

      await fetchDashboardData();
      showMessage(`Contact message marked as ${status}.`);
    } catch (error) {
      showMessage(error.message || 'Unable to update contact status.', 'error');
    }
  };

  const deleteContact = async (contactId) => {
    try {
      const response = await fetch(`/api/admin/contacts/${contactId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Unable to delete contact message.');
      }

      await fetchDashboardData();
      showMessage('Contact message deleted.');
    } catch (error) {
      showMessage(error.message || 'Unable to delete contact message.', 'error');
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
        <h2>Booking operations & arena management</h2>
      </div>

      <div className="auth-tabs" style={{ marginBottom: '24px' }}>
        <button
          type="button"
          className={`auth-tab ${activeTab === 'bookings' ? 'active' : ''}`}
          onClick={() => setActiveTab('bookings')}
        >
          📅 Booking Operations
        </button>
        <button
          type="button"
          className={`auth-tab ${activeTab === 'arenas' ? 'active' : ''}`}
          onClick={() => setActiveTab('arenas')}
        >
          🏟️ Arena Management ({arenas.length})
        </button>
        <button
          type="button"
          className={`auth-tab ${activeTab === 'contacts' ? 'active' : ''}`}
          onClick={() => setActiveTab('contacts')}
        >
          ✉️ Customer Messages {adminSummary.unreadContacts > 0 ? `(${adminSummary.unreadContacts} New)` : ''}
        </button>
      </div>

      <div className="admin-stat-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <div className="admin-stat-card glass-shine">
          <span>Total Bookings</span>
          <strong>{adminSummary.totalBookings}</strong>
        </div>
        <div className="admin-stat-card glass-shine">
          <span>Active Arenas</span>
          <strong>{arenas.length}</strong>
        </div>
        <div className="admin-stat-card glass-shine">
          <span>Top Sport</span>
          <strong>{adminSummary.topSport}</strong>
        </div>
        <div className="admin-stat-card glass-shine">
          <span>Unread Messages</span>
          <strong style={{ color: adminSummary.unreadContacts > 0 ? 'var(--warning)' : 'inherit' }}>
            {adminSummary.unreadContacts || 0}
          </strong>
        </div>
      </div>

      {activeTab === 'bookings' && (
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
      )}

      {activeTab === 'arenas' && (
        <div className="dashboard-card glass-shine">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div>
              <p className="eyebrow">ARENA LISTING</p>
              <h2>Manage Sports & Courts</h2>
            </div>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                setEditingArena(null);
                setArenaForm({ name: '', rate: '', description: '', icon: '⚽' });
                setShowArenaModal(true);
              }}
            >
              + Add New Arena
            </button>
          </div>

          <div className="sports-grid">
            {arenas.map((arena) => (
              <article key={arena._id || arena.slug} className="sport-card glass-shine">
                <div className="sport-card-top">
                  <div className="sport-icon-wrap">{arena.icon || '⚽'}</div>
                  <span
                    className={`status-pill-table ${arena.isAvailable ? 'status-approved' : 'status-cancelled'}`}
                    style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                  >
                    {arena.isAvailable ? 'Available' : 'Currently Unavailable'}
                  </span>
                </div>
                <h3>{arena.name}</h3>
                <p>{arena.description || 'Indoor arena venue'}</p>
                <div className="price-tag">{arena.price || `NPR ${arena.rate}/hr`}</div>

                <div className="status-actions" style={{ marginTop: '16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="small-btn approve"
                    onClick={() => {
                      setEditingArena(arena);
                      setArenaForm({ name: arena.name, rate: arena.rate, description: arena.description, icon: arena.icon || '⚽' });
                      setShowArenaModal(true);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={`small-btn ${arena.isAvailable ? 'cancel' : 'approve'}`}
                    onClick={() => toggleArenaAvailability(arena)}
                  >
                    {arena.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                  </button>
                  {arena._id && (
                    <button type="button" className="small-btn delete" onClick={() => deleteArena(arena)}>
                      Delete
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'contacts' && (
        <div className="dashboard-card admin-table-card glass-shine">
          <div className="section-heading compact-heading">
            <p className="eyebrow">CUSTOMER MESSAGES</p>
            <h2>Inquiries & Support Requests</h2>
          </div>

          <div className="table-wrap">
            <table className="booking-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact Info</th>
                  <th>Subject</th>
                  <th>Message</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {contacts.length > 0 ? (
                  contacts.map((contact) => (
                    <tr key={contact._id}>
                      <td><strong>{contact.name}</strong></td>
                      <td>
                        <div>{contact.email}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{contact.phone || '—'}</div>
                      </td>
                      <td>{contact.subject}</td>
                      <td style={{ maxWidth: '300px', whiteSpace: 'normal', fontSize: '0.85rem' }}>{contact.message}</td>
                      <td>
                        <span className={`status-pill-table status-${contact.status === 'read' ? 'approved' : contact.status === 'replied' ? 'paid' : 'pending'}`}>
                          {contact.status}
                        </span>
                      </td>
                      <td>
                        <div className="status-actions">
                          {contact.status === 'new' && (
                            <button type="button" className="small-btn approve" onClick={() => updateContactStatus(contact._id, 'read')}>
                              Mark Read
                            </button>
                          )}
                          {contact.status !== 'replied' && (
                            <button type="button" className="small-btn approve" onClick={() => updateContactStatus(contact._id, 'replied')}>
                              Mark Replied
                            </button>
                          )}
                          <button type="button" className="small-btn delete" onClick={() => deleteContact(contact._id)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="empty-state">No contact messages submitted yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showArenaModal && (
        <div className="payment-overlay" role="dialog">
          <div className="payment-modal glass-shine">
            <h3>{editingArena ? 'Edit Arena Details' : 'Add New Sports Arena'}</h3>
            <form className="booking-form" onSubmit={handleSaveArena} style={{ marginTop: '16px' }}>
              <label className="full-width">
                Arena Name
                <input
                  type="text"
                  placeholder="e.g. Badminton Court A"
                  value={arenaForm.name}
                  onChange={(e) => setArenaForm((prev) => ({ ...prev, name: e.target.value }))}
                  required
                />
              </label>

              <label className="full-width">
                Hourly Rate (NPR)
                <input
                  type="number"
                  placeholder="1200"
                  value={arenaForm.rate}
                  onChange={(e) => setArenaForm((prev) => ({ ...prev, rate: e.target.value }))}
                  required
                />
              </label>

              <label className="full-width">
                Icon Emoji
                <input
                  type="text"
                  placeholder="⚽ or 🏸 or 🏀"
                  value={arenaForm.icon}
                  onChange={(e) => setArenaForm((prev) => ({ ...prev, icon: e.target.value }))}
                />
              </label>

              <label className="full-width">
                Description
                <textarea
                  placeholder="Details about court surface, lighting, or equipment..."
                  value={arenaForm.description}
                  onChange={(e) => setArenaForm((prev) => ({ ...prev, description: e.target.value }))}
                />
              </label>

              <div className="full-width payment-modal-actions" style={{ marginTop: '12px' }}>
                <button type="button" className="secondary-btn" onClick={() => setShowArenaModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn">
                  {editingArena ? 'Update Arena' : 'Create Arena'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {message ? <p className={`form-message ${messageType}`}>{message}</p> : null}
    </section>
  );
}
