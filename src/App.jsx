import { useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateAmount,
  getSlotAvailability,
  parseDurationHours,
} from './utils/slots.js';

const initialForm = {
  customerName: '',
  phone: '',
  sport: 'Futsal',
  date: '',
  timeSlot: '',
  duration: '2 hours',
  notes: '',
};

const features = [
  'Instant slot booking',
  'Owner-friendly management dashboard',
  'Real-time availability visibility',
  'Built for Butwal sports communities',
];

const stats = [
  { value: '4+', label: 'Indoor sports' },
  { value: '24/7', label: 'Booking access' },
  { value: '100%', label: 'Digital reservation flow' },
];

const durations = ['1 hour', '2 hours', '3 hours', '4 hours'];

const fallbackSports = [
  { name: 'Futsal', slug: 'futsal', description: 'Premium indoor football turf and match-ready facilities.', price: 'NPR 1,800/hr', availability: '12 slots available' },
  { name: 'CricSal', slug: 'cricsal', description: 'Safe, fast-paced cricket simulation experiences for teams.', price: 'NPR 1,500/hr', availability: '9 slots available' },
  { name: 'Snooker', slug: 'snooker', description: 'Professional snooker tables with tournament-style ambiance.', price: 'NPR 800/hr', availability: '6 slots available' },
  { name: 'Table Tennis', slug: 'table-tennis', description: 'Skill-focused table tennis spaces for casual and competitive play.', price: 'NPR 600/hr', availability: '8 slots available' },
];

const todayString = () => new Date().toISOString().split('T')[0];

const formatCurrency = (amount) => `NPR ${amount.toLocaleString()}`;

export default function App() {
  const [sports, setSports] = useState([]);
  const [sportsLoading, setSportsLoading] = useState(true);
  const [recentBookings, setRecentBookings] = useState([]);
  const [paymentConfig, setPaymentConfig] = useState({ mode: 'demo', publicKey: '', currency: 'NPR' });
  const [adminSummary, setAdminSummary] = useState({
    totalBookings: 0,
    uniqueSports: 0,
    topSport: 'N/A',
  });
  const [bookingForm, setBookingForm] = useState(initialForm);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [activeView, setActiveView] = useState('home');
  const [navScrolled, setNavScrolled] = useState(false);
  const [adminToken, setAdminToken] = useState(() => localStorage.getItem('bookmyarena_admin_token') || '');
  const [adminCredentials, setAdminCredentials] = useState({
    email: 'admin@bookmyarena.com',
    password: 'admin123',
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAdminAuthenticating, setIsAdminAuthenticating] = useState(false);
  const [showDemoPayment, setShowDemoPayment] = useState(false);
  const sectionRefs = useRef([]);

  const sportOptions = sports.length > 0 ? sports : fallbackSports;
  const bookingAmount = calculateAmount(bookingForm.sport, bookingForm.duration);
  const dashboardDate = bookingForm.date || todayString();

  const slotAvailability = useMemo(() => {
    if (!bookingForm.sport || !dashboardDate || !bookingForm.duration) return [];
    return getSlotAvailability(
      recentBookings,
      bookingForm.sport,
      dashboardDate,
      bookingForm.duration
    );
  }, [recentBookings, bookingForm.sport, dashboardDate, bookingForm.duration]);

  const availableCount = slotAvailability.filter((slot) => slot.available).length;

  const showMessage = (content, type = 'success') => {
    setMessage(content);
    setMessageType(type);
  };

  const fetchDashboardData = async () => {
    try {
      const bookingsResponse = await fetch('/api/bookings');
      const bookingsData = await bookingsResponse.json();
      setRecentBookings(bookingsData);

      if (!adminToken) {
        setAdminSummary({
          totalBookings: bookingsData.length,
          uniqueSports: 0,
          topSport: 'N/A',
        });
        return;
      }

      const summaryResponse = await fetch('/api/admin/summary', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const summaryData = await summaryResponse.json();
      setAdminSummary(summaryData);
    } catch (error) {
      console.error('Failed to load dashboard data', error);
      showMessage(error.message || 'Dashboard data is not available right now.', 'error');
    }
  };

  useEffect(() => {
    const fetchInitialData = async () => {
      setSportsLoading(true);
      try {
        const [sportsResponse, paymentResponse] = await Promise.all([
          fetch('/api/sports'),
          fetch('/api/payment/config'),
        ]);

        const sportsData = await sportsResponse.json();
        const paymentData = await paymentResponse.json();
        setSports(sportsData);
        setPaymentConfig(paymentData);
      } catch (error) {
        console.error('Failed to load initial data', error);
        setSports(fallbackSports);
      } finally {
        setSportsLoading(false);
      }
    };

    fetchInitialData();
    fetchDashboardData();
  }, [adminToken]);

  useEffect(() => {
    const handleScroll = () => setNavScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );

    sectionRefs.current.forEach((section) => {
      if (section) observer.observe(section);
    });

    return () => observer.disconnect();
  }, [activeView, sportsLoading]);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => {
      setMessage('');
      setMessageType('success');
    }, 4000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  useEffect(() => {
    if (!bookingForm.timeSlot) return;
    const stillValid = slotAvailability.some(
      (slot) => slot.label === bookingForm.timeSlot && slot.available
    );
    if (!stillValid) {
      setBookingForm((current) => ({ ...current, timeSlot: '' }));
    }
  }, [slotAvailability, bookingForm.timeSlot]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setBookingForm((current) => ({
      ...current,
      [name]: value,
      ...(name === 'date' || name === 'sport' || name === 'duration' ? { timeSlot: '' } : {}),
    }));
  };

  const handleSlotSelect = (slotLabel) => {
    const slot = slotAvailability.find((item) => item.label === slotLabel);
    if (!slot || slot.booked) return;
    setBookingForm((current) => ({ ...current, timeSlot: slotLabel }));
  };

  const createBooking = async (paymentToken, paymentMethod) => {
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...bookingForm,
        amount: bookingAmount,
        paymentToken,
        paymentMethod,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Booking failed');
    }

    await fetchDashboardData();
    showMessage(`Booking confirmed! Payment of ${formatCurrency(bookingAmount)} received.`);
    setBookingForm(initialForm);
  };

  const openKhaltiPayment = () => {
    if (!window.KhaltiCheckout || !paymentConfig.publicKey) {
      setShowDemoPayment(true);
      return;
    }

    const checkout = new window.KhaltiCheckout({
      publicKey: paymentConfig.publicKey,
      productIdentity: `arena-${Date.now()}`,
      productName: `${bookingForm.sport} Arena Booking`,
      productUrl: window.location.origin,
      eventHandler: {
        onSuccess: async (payload) => {
          try {
            await createBooking(payload.token, 'khalti');
          } catch (error) {
            showMessage(error.message || 'Booking failed after payment.', 'error');
          } finally {
            setIsSubmitting(false);
          }
        },
        onError: () => {
          showMessage('Khalti payment was not completed.', 'error');
          setIsSubmitting(false);
        },
        onClose: () => {
          setIsSubmitting(false);
        },
      },
    });

    checkout.show({ amount: bookingAmount * 100 });
  };

  const handleDemoPayment = async () => {
    setShowDemoPayment(false);
    try {
      await createBooking(`demo-${Date.now()}`, 'demo');
    } catch (error) {
      showMessage(error.message || 'Demo payment booking failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!bookingForm.timeSlot) {
      showMessage('Please select a preferred time slot.', 'error');
      return;
    }

    setIsSubmitting(true);

    if (paymentConfig.mode === 'khalti' && paymentConfig.publicKey) {
      openKhaltiPayment();
      return;
    }

    setShowDemoPayment(true);
  };

  const handleNavClick = (view, sectionId) => {
    setActiveView(view);
    if (sectionId) {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAdminLogin = async (event) => {
    event.preventDefault();
    setIsAdminAuthenticating(true);

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adminCredentials),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Admin login failed.');
      }

      localStorage.setItem('bookmyarena_admin_token', result.token);
      setAdminToken(result.token);
      showMessage('Admin logged in successfully.');
      setActiveView('admin');
      await fetchDashboardData();
    } catch (error) {
      showMessage(error.message || 'Admin login failed.', 'error');
    } finally {
      setIsAdminAuthenticating(false);
    }
  };

  const handleAdminLogout = async () => {
    try {
      if (adminToken) {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      }

      localStorage.removeItem('bookmyarena_admin_token');
      setAdminToken('');
      showMessage('Admin session ended.');
      setActiveView('home');
    } catch (error) {
      showMessage(error.message || 'Unable to logout admin.', 'error');
    }
  };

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

  const filteredBookings = recentBookings.filter((booking) => {
    const matchesQuery = !searchQuery ||
      booking.customerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      booking.phone?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      booking.sport?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || booking.status === statusFilter;

    return matchesQuery && matchesStatus;
  });

  const addSectionRef = (element) => {
    if (element && !sectionRefs.current.includes(element)) {
      sectionRefs.current.push(element);
    }
  };

  const renderLiveAvailability = () => (
    <div className="availability-dashboard">
      <div className="availability-meta">
        <span className="availability-chip"><strong>{bookingForm.sport}</strong></span>
        <span className="availability-chip">Date: <strong>{dashboardDate}</strong></span>
        <span className="availability-chip">Duration: <strong>{bookingForm.duration}</strong></span>
      </div>

      {slotAvailability.length > 0 ? (
        <>
          <div className="availability-summary">
            <span>Available slots</span>
            <strong>{availableCount} / {slotAvailability.length}</strong>
          </div>
          <div className="availability-list">
            {slotAvailability.map((slot) => (
              <div
                key={slot.id}
                className={`availability-slot ${slot.available ? 'available' : 'booked'}`}
              >
                <div>
                  <div className="slot-label">{slot.label}</div>
                  <div className="slot-period">{slot.period}</div>
                </div>
                <span className={`availability-badge ${slot.available ? 'open' : 'taken'}`}>
                  {slot.available ? 'Open' : 'Booked'}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="empty-state">Select sport and duration to view available time slots.</p>
      )}
    </div>
  );

  const renderAdminDashboard = () => (
    <section className="section admin-shell visible" ref={addSectionRef}>
      <div className="section-heading">
        <p className="eyebrow">ADMIN DASHBOARD</p>
        <h2>Booking operations and analytics</h2>
      </div>

      {!adminToken ? (
        <div className="dashboard-card admin-table-card">
          <div className="section-heading compact-heading">
            <p className="eyebrow">ADMIN ACCESS</p>
            <h2>Securely manage bookings</h2>
          </div>

          <form className="booking-form" onSubmit={handleAdminLogin}>
            <label>
              Admin Email
              <input
                value={adminCredentials.email}
                onChange={(event) => setAdminCredentials((current) => ({ ...current, email: event.target.value }))}
                required
              />
            </label>
            <label>
              Admin Password
              <input
                type="password"
                value={adminCredentials.password}
                onChange={(event) => setAdminCredentials((current) => ({ ...current, password: event.target.value }))}
                required
              />
            </label>
            <button className="primary-btn full-width" type="submit" disabled={isAdminAuthenticating}>
              {isAdminAuthenticating ? 'Checking access...' : 'Login to Admin'}
            </button>
          </form>
        </div>
      ) : (
        <>
          <div className="admin-stat-grid">
            <div className="admin-stat-card">
              <span>Total Bookings</span>
              <strong>{adminSummary.totalBookings}</strong>
            </div>
            <div className="admin-stat-card">
              <span>Sports Covered</span>
              <strong>{adminSummary.uniqueSports}</strong>
            </div>
            <div className="admin-stat-card">
              <span>Top Sport</span>
              <strong>{adminSummary.topSport}</strong>
            </div>
          </div>

          <div className="dashboard-card admin-table-card">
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

          <div className="section-heading compact-heading">
            <button type="button" className="secondary-btn" onClick={handleAdminLogout}>Logout Admin</button>
          </div>
        </>
      )}
    </section>
  );

  return (
    <div className="app-shell">
      <div className="ambient-orb ambient-orb-1" aria-hidden="true" />
      <div className="ambient-orb ambient-orb-2" aria-hidden="true" />
      <div className="ambient-orb ambient-orb-3" aria-hidden="true" />

      {showDemoPayment && (
        <div className="payment-overlay" role="dialog" aria-modal="true" aria-label="Demo payment">
          <div className="payment-modal">
            <h3>Complete Payment</h3>
            <p>
              Pay <strong>{formatCurrency(bookingAmount)}</strong> for {bookingForm.sport} on {bookingForm.date} ({bookingForm.timeSlot}).
              {paymentConfig.mode === 'demo' && ' Demo mode — no real charge.'}
            </p>
            <div className="payment-modal-actions">
              <button type="button" className="secondary-btn" onClick={() => { setShowDemoPayment(false); setIsSubmitting(false); }}>
                Cancel
              </button>
              <button type="button" className="primary-btn pay-btn" onClick={handleDemoPayment}>
                {paymentConfig.mode === 'demo' ? 'Simulate Payment' : 'Confirm Payment'}
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="hero">
        <nav className={`nav ${navScrolled ? 'scrolled' : ''}`}>
          <div className="nav-inner">
            <div className="brand">
              <span className="brand-badge">
                <span className="brand-badge-inner">B</span>
              </span>
              <div className="brand-text">
                <span className="brand-name">BookMyArena</span>
                <span className="brand-tagline">Butwal Sports</span>
              </div>
            </div>
            <div className="nav-links">
              <button type="button" className={`link-button ${activeView === 'home' ? 'active' : ''}`} onClick={() => handleNavClick('home', 'top')}>Home</button>
              <button type="button" className={`link-button ${activeView === 'booking' ? 'active' : ''}`} onClick={() => handleNavClick('booking', 'booking')}>Booking</button>
              <button type="button" className={`link-button ${activeView === 'admin' ? 'active' : ''}`} onClick={() => handleNavClick('admin', 'admin')}>Admin</button>
            </div>
            <button type="button" className="nav-cta" onClick={() => handleNavClick('booking', 'booking')}>
              <span>Book Now</span>
            </button>
          </div>
        </nav>

        <div className="hero-content" id="top">
          <div className="hero-copy">
            <div className="location-pill">
              <span className="location-dot" />
              Butwal, Nepal
            </div>
            <p className="eyebrow">Premium Indoor Sports Platform</p>
            <h1>
              <span className="hero-line">Book your favourite</span>
              <span className="hero-line hero-accent">indoor sports in minutes.</span>
            </h1>
            <p className="subtext">
              BookMyArena helps teams, friends, and passionate players in Butwal reserve premium
              Futsal, CricSal, Snooker, and Table Tennis slots with a polished digital experience.
            </p>
            <div className="hero-actions">
              <button type="button" className="primary-btn" onClick={() => handleNavClick('booking', 'booking')}>Explore Venues</button>
              <button type="button" className="secondary-btn" onClick={() => handleNavClick('admin', 'admin')}>Admin Access</button>
            </div>
            <div className="hero-badges">
              <span>⚡ Fast booking</span>
              <span>💳 Khalti payments</span>
              <span>📍 Local Butwal focus</span>
            </div>
          </div>

          <div className="hero-card glass-shine">
            <div className="hero-card-glow" aria-hidden="true" />
            <div className="status-pill">Live Arena Availability</div>
            <div className="booking-grid">
              {sportOptions.map((sport) => (
                <div key={sport.slug || sport.name}>
                  <strong>{sport.name}</strong>
                  <span>{sport.availability || 'Available Now'}</span>
                </div>
              ))}
            </div>
            <div className="stats-row">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className={`main-content ${activeView === 'admin' ? 'view-admin' : 'view-home'}`}>
        {activeView === 'admin' ? (
          renderAdminDashboard()
        ) : (
          <>
            <section className="section" id="sports" ref={addSectionRef}>
              <div className="section-heading">
                <p className="eyebrow">OUR SPORTS</p>
                <h2>Sports for every competitive spirit</h2>
                <div className="heading-line" aria-hidden="true" />
              </div>
              <div className="sports-grid">
                {sportsLoading ? (
                  Array.from({ length: 4 }).map((_, index) => (
                    <div className="skeleton skeleton-card" key={`skeleton-${index}`} />
                  ))
                ) : (
                  sportOptions.map((sport, index) => (
                    <article
                      className="sport-card glass-shine"
                      key={sport.slug || sport.name}
                      data-sport={sport.slug || sport.name}
                      style={{ animationDelay: `${index * 0.1}s` }}
                    >
                      <div className="sport-card-top">
                        <div className="sport-icon-wrap">{['⚽', '🏏', '🎱', '🏓'][index]}</div>
                        <span className="sport-number">0{index + 1}</span>
                      </div>
                      <h3>{sport.name}</h3>
                      <p>{sport.description || 'Premium indoor sports venue reservation'}</p>
                      <div className="price-tag">{sport.price || 'NPR 600/hr'}</div>
                      <button type="button" className="sport-reserve-btn" onClick={() => handleNavClick('booking', 'booking')}>
                        Reserve Slot
                        <span className="btn-arrow">→</span>
                      </button>
                    </article>
                  ))
                )}
              </div>
            </section>

            <section className="section process-grid" ref={addSectionRef}>
              <div className="process-card glass-shine">
                <p className="eyebrow">HOW IT WORKS</p>
                <h2>Simple steps from booking to game-day readiness</h2>
                <div className="steps">
                  <div className="step-item"><span className="step-num">01</span><span>Pick your sport, duration, and time slot.</span></div>
                  <div className="step-item"><span className="step-num">02</span><span>Pay securely via Khalti.</span></div>
                  <div className="step-item"><span className="step-num">03</span><span>Get instant booking confirmation.</span></div>
                </div>
              </div>
              <div className="process-card glow-card glass-shine">
                <p className="eyebrow">WHY PLAYERS LOVE IT</p>
                <h2>Professional and fast from first click to final confirmation.</h2>
                <p className="subtext compact">Designed for groups, teams, and casual players who want a premium arena booking experience in Butwal.</p>
              </div>
            </section>

            <section className="section dashboard-grid" id="booking" ref={addSectionRef}>
              <div className="dashboard-card glass-shine">
                <div className="section-heading">
                  <p className="eyebrow">LIVE DASHBOARD</p>
                  <h2>Available time slots</h2>
                  <div className="heading-line" aria-hidden="true" />
                </div>
                {renderLiveAvailability()}
              </div>

              <div className="dashboard-card glass-shine">
                <div className="section-heading">
                  <p className="eyebrow">BOOK A SLOT</p>
                  <h2>Create your arena reservation</h2>
                </div>

                <form className="booking-form" onSubmit={handleSubmit}>
                  <label>
                    Customer Name
                    <input name="customerName" value={bookingForm.customerName} onChange={handleChange} placeholder="Your full name" required />
                  </label>
                  <label>
                    Phone Number
                    <input name="phone" type="tel" value={bookingForm.phone} onChange={handleChange} placeholder="98XXXXXXXX" required />
                  </label>
                  <label>
                    Sport
                    <select name="sport" value={bookingForm.sport} onChange={handleChange}>
                      {sportOptions.map((sport) => (
                        <option key={sport.slug || sport.name} value={sport.name}>
                          {sport.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Date
                    <input type="date" name="date" value={bookingForm.date} onChange={handleChange} min={todayString()} required />
                  </label>
                  <label>
                    Duration
                    <select name="duration" value={bookingForm.duration} onChange={handleChange}>
                      {durations.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  </label>

                  <div className="time-slot-section">
                    <div className="time-slot-header">
                      <label>Preferred Hours</label>
                      <div className="time-slot-legend">
                        <span className="legend-item"><span className="legend-dot available" /> Available</span>
                        <span className="legend-item"><span className="legend-dot selected" /> Selected</span>
                        <span className="legend-item"><span className="legend-dot booked" /> Booked</span>
                      </div>
                    </div>

                    {!bookingForm.date ? (
                      <p className="time-slot-hint warning">Select a date first to view time slots for your chosen duration.</p>
                    ) : slotAvailability.length === 0 ? (
                      <p className="time-slot-hint warning">No slots available for this duration. Try a shorter duration.</p>
                    ) : (
                      <div className="time-slot-grid">
                        {slotAvailability.map((slot) => {
                          const selected = bookingForm.timeSlot === slot.label;

                          return (
                            <button
                              key={slot.id}
                              type="button"
                              className={`time-slot-btn ${slot.booked ? 'booked' : ''} ${selected ? 'selected' : ''}`}
                              onClick={() => handleSlotSelect(slot.label)}
                              disabled={slot.booked}
                              aria-pressed={selected}
                            >
                              <span className="slot-time">{slot.label}</span>
                              <span className="slot-period">{slot.period} · {bookingForm.duration}</span>
                              {slot.booked && <span className="slot-status">Booked</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <label className="full-width">
                    Notes
                    <textarea name="notes" value={bookingForm.notes} onChange={handleChange} rows="3" placeholder="Any special requests or team size..." />
                  </label>

                  <div className="payment-summary">
                    <h3>Payment Summary</h3>
                    <div className="payment-rows">
                      <div className="payment-row">
                        <span>Sport rate</span>
                        <span>{formatCurrency(calculateAmount(bookingForm.sport, '1 hour'))}/hr</span>
                      </div>
                      <div className="payment-row">
                        <span>Duration</span>
                        <span>{parseDurationHours(bookingForm.duration)} hour(s)</span>
                      </div>
                      <div className="payment-row total">
                        <span>Total</span>
                        <span>{formatCurrency(bookingAmount)}</span>
                      </div>
                    </div>
                    <div className="payment-methods">
                      <span className="payment-method-badge">💜 Khalti</span>
                      <span className="payment-method-badge">🏦 eBanking</span>
                      <span className="payment-method-badge">📱 Mobile Banking</span>
                      {paymentConfig.mode === 'demo' && (
                        <span className="payment-method-badge">🧪 Demo Mode</span>
                      )}
                    </div>
                  </div>

                  <button
                    className={`primary-btn full-width pay-btn ${isSubmitting ? 'loading' : ''}`}
                    type="submit"
                    disabled={isSubmitting || !bookingForm.timeSlot || !bookingForm.date}
                  >
                    {isSubmitting
                      ? 'Processing...'
                      : paymentConfig.mode === 'khalti' && paymentConfig.publicKey
                        ? <>Pay <span className="khalti-logo">{formatCurrency(bookingAmount)}</span> with Khalti</>
                        : `Pay ${formatCurrency(bookingAmount)} & Confirm`}
                  </button>
                  {message ? <p className={`form-message ${messageType}`}>{message}</p> : null}
                </form>
              </div>
            </section>

            <section className="section features" id="why" ref={addSectionRef}>
              <div className="section-heading">
                <p className="eyebrow">WHY CHOOSE US</p>
                <h2>Professional booking experience for arena owners and customers</h2>
              </div>
              <div className="features-list">
                {features.map((item) => (
                  <div className="feature-item" key={item}>
                    <span>✓</span>
                    <p>{item}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="section cta-section glass-shine" id="contact" ref={addSectionRef}>
              <div className="cta-glow" aria-hidden="true" />
              <div>
                <p className="eyebrow">BOOKING MADE SIMPLE</p>
                <h2>Reserve your arena slot today.</h2>
              </div>
              <button type="button" className="primary-btn" onClick={() => handleNavClick('booking', 'booking')}>Get Started</button>
            </section>
          </>
        )}
      </main>

      <footer className="site-footer">
        <div>
          <strong>BookMyArena</strong> — Indoor sports booking for Butwal, Nepal
        </div>
        <div className="footer-links">
          <button type="button" onClick={() => handleNavClick('home', 'top')}>Home</button>
          <button type="button" onClick={() => handleNavClick('booking', 'booking')}>Book</button>
          <button type="button" onClick={() => handleNavClick('admin', 'admin')}>Admin</button>
        </div>
      </footer>
    </div>
  );
}
