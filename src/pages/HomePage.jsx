import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  calculateAmount,
  parseDurationHours,
} from '../utils/slots.js';
import {
  durations,
  fallbackSports,
  features,
  initialForm,
} from '../utils/constants.js';
import { formatCurrency, todayString } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMessage } from '../context/MessageContext.jsx';
import PaymentModal from '../components/PaymentModal.jsx';

export default function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, userToken } = useAuth();
  const { message, messageType, showMessage } = useMessage();
  const [sports, setSports] = useState([]);
  const [sportsLoading, setSportsLoading] = useState(true);
  const [slotAvailability, setSlotAvailability] = useState([]);
  const [paymentConfig, setPaymentConfig] = useState({ mode: 'demo', publicKey: '', currency: 'NPR' });
  const [bookingForm, setBookingForm] = useState(initialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDemoPayment, setShowDemoPayment] = useState(false);

  // Contact form state
  const [contactForm, setContactForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [isSendingContact, setIsSendingContact] = useState(false);
  const sectionRefs = useRef([]);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace('#', '');
      const el = document.getElementById(targetId);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      }
    }
  }, [location]);

  const sportOptions = sports.length > 0 ? sports : fallbackSports;
  const activeSportObj = sportOptions.find((s) => s.name === bookingForm.sport);
  const activeRate = activeSportObj?.rate || null;
  const bookingAmount = calculateAmount(bookingForm.sport, bookingForm.duration, activeRate);
  const dashboardDate = bookingForm.date || todayString();
  const availableCount = slotAvailability.filter((slot) => slot.available).length;

  useEffect(() => {
    if (user) {
      setBookingForm((current) => ({
        ...current,
        customerName: user.name || current.customerName,
        phone: user.phone || current.phone,
      }));
    }
  }, [user]);

  useEffect(() => {
    const fetchInitialData = async () => {
      setSportsLoading(true);
      try {
        const [sportsResponse, paymentResponse] = await Promise.all([
          fetch('/api/sports'),
          fetch('/api/payment/config'),
        ]);
        setSports(await sportsResponse.json());
        setPaymentConfig(await paymentResponse.json());
      } catch {
        setSports(fallbackSports);
      } finally {
        setSportsLoading(false);
      }
    };

    fetchInitialData();
  }, []);

  useEffect(() => {
    if (!bookingForm.sport || !dashboardDate || !bookingForm.duration) {
      setSlotAvailability([]);
      return;
    }

    const fetchAvailability = async () => {
      try {
        const params = new URLSearchParams({
          sport: bookingForm.sport,
          date: dashboardDate,
          duration: bookingForm.duration,
        });
        const response = await fetch(`/api/availability?${params}`);
        const data = await response.json();
        setSlotAvailability(data.slots || []);
      } catch {
        setSlotAvailability([]);
      }
    };

    fetchAvailability();
  }, [bookingForm.sport, bookingForm.duration, dashboardDate]);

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
  }, [sportsLoading]);

  useEffect(() => {
    if (!bookingForm.timeSlot) return;
    const stillValid = slotAvailability.some(
      (slot) => slot.label === bookingForm.timeSlot && slot.available
    );
    if (!stillValid) {
      setBookingForm((current) => ({ ...current, timeSlot: '' }));
    }
  }, [slotAvailability, bookingForm.timeSlot]);

  const addSectionRef = (element) => {
    if (element && !sectionRefs.current.includes(element)) {
      sectionRefs.current.push(element);
    }
  };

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

  const createBooking = async (paymentToken, paymentMethod, paymentDetails = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    if (userToken) {
      headers.Authorization = `Bearer ${userToken}`;
    }

    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...bookingForm,
        amount: bookingAmount,
        paymentToken,
        paymentMethod,
        paymentDetails,
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || 'Booking failed');
    }

    showMessage(`Booking confirmed! Payment of ${formatCurrency(bookingAmount)} received via ${paymentMethod.toUpperCase()}.`);
    setBookingForm((current) => ({
      ...initialForm,
      customerName: user?.name || '',
      phone: user?.phone || '',
      sport: current.sport,
    }));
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
        onClose: () => setIsSubmitting(false),
      },
    });

    checkout.show({ amount: bookingAmount * 100 });
  };

  const handleGatewayPayment = async (gateway = 'demo', details = {}) => {
    setShowDemoPayment(false);
    try {
      if (gateway === 'khalti' && paymentConfig.publicKey && window.KhaltiCheckout) {
        openKhaltiPayment();
        return;
      }
      await createBooking(`${gateway}-${Date.now()}`, gateway, details);
    } catch (error) {
      showMessage(error.message || 'Payment booking failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.email || !contactForm.subject || !contactForm.message) {
      showMessage('Please fill in all required fields.', 'error');
      return;
    }
    setIsSendingContact(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to send message.');
      }
      showMessage('Thank you! Your message has been sent to BookMyArena support.');
      setContactForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      showMessage(err.message || 'Failed to submit contact request.', 'error');
    } finally {
      setIsSendingContact(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!userToken || !user) {
      showMessage('Please sign in or create an account with valid email & phone to book an arena.', 'error');
      navigate('/login', { state: { from: '/#booking' } });
      return;
    }

    if (!bookingForm.timeSlot) {
      showMessage('Please select a preferred time slot.', 'error');
      return;
    }

    setIsSubmitting(true);
    setShowDemoPayment(true);
  };

  return (
    <>
      {showDemoPayment && (
        <PaymentModal
          amount={bookingAmount}
          sport={bookingForm.sport}
          date={bookingForm.date}
          timeSlot={bookingForm.timeSlot}
          mode={paymentConfig.mode}
          onCancel={() => { setShowDemoPayment(false); setIsSubmitting(false); }}
          onConfirm={handleGatewayPayment}
        />
      )}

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
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                <div className="sport-card-top">
                  <div className="sport-icon-wrap">{['⚽', '🏏', '🎱', '🏓'][index]}</div>
                  <span className="sport-number">0{index + 1}</span>
                </div>
                <h3>{sport.name}</h3>
                <p>{sport.description || 'Premium indoor sports venue reservation'}</p>
                <div className="price-tag">{sport.price || 'NPR 600/hr'}</div>
                <a href="#booking" className="sport-reserve-btn">
                  Reserve Slot
                  <span className="btn-arrow">→</span>
                </a>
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
                    <div key={slot.id} className={`availability-slot ${slot.available ? 'available' : 'booked'}`}>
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
        </div>

        <div className="dashboard-card glass-shine">
          <div className="section-heading">
            <p className="eyebrow">BOOK A SLOT</p>
            <h2>Create your arena reservation</h2>
          </div>

          {!user && (
            <div className="otp-box-wrapper" style={{ marginBottom: '16px', background: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.3)', padding: '12px 16px' }}>
              <div style={{ color: '#ef4444', fontWeight: '700', fontSize: '0.9rem', marginBottom: '4px' }}>
                🔒 Login Required to Book Arena
              </div>
              <p style={{ margin: 0, fontSize: '0.825rem', color: 'var(--text-secondary)' }}>
                You must be logged in with a verified account (Mobile SMS or Email OTP) to book an arena. Please{' '}
                <Link to="/login" state={{ from: '/#booking' }} style={{ color: '#60bb46', fontWeight: '600', textDecoration: 'underline' }}>
                  Sign In
                </Link>{' '}
                or{' '}
                <Link to="/register" style={{ color: '#60bb46', fontWeight: '600', textDecoration: 'underline' }}>
                  Create an Account
                </Link>.
              </p>
            </div>
          )}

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
                  <option
                    key={sport.slug || sport.name}
                    value={sport.name}
                    disabled={sport.isAvailable === false}
                  >
                    {sport.name} {sport.isAvailable === false ? '(Currently Unavailable)' : ''}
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
                  <span>{formatCurrency(calculateAmount(bookingForm.sport, '1 hour', activeRate))}/hr</span>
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
            </div>

            <button
              className={`primary-btn full-width pay-btn ${isSubmitting ? 'loading' : ''}`}
              type="submit"
              disabled={isSubmitting || !bookingForm.timeSlot || !bookingForm.date}
            >
              {isSubmitting
                ? 'Processing...'
                : !user
                  ? `🔒 Sign In / Register to Book (${formatCurrency(bookingAmount)})`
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

      <section className="section dashboard-card glass-shine" id="contact" ref={addSectionRef} style={{ marginTop: '32px' }}>
        <div className="section-heading">
          <p className="eyebrow">GET IN TOUCH</p>
          <h2>Contact Arena Support</h2>
          <p className="subtext compact">Have a question or special arena request? Send a message directly to our team.</p>
        </div>

        <form className="booking-form" onSubmit={handleContactSubmit}>
          <label>
            Full Name
            <input
              type="text"
              placeholder="Your Name"
              value={contactForm.name}
              onChange={(e) => setContactForm((prev) => ({ ...prev, name: e.target.value }))}
              required
            />
          </label>

          <label>
            Email Address
            <input
              type="email"
              placeholder="you@gmail.com"
              value={contactForm.email}
              onChange={(e) => setContactForm((prev) => ({ ...prev, email: e.target.value }))}
              required
            />
          </label>

          <label>
            Phone Number (Optional)
            <input
              type="tel"
              placeholder="9841234567"
              value={contactForm.phone}
              onChange={(e) => setContactForm((prev) => ({ ...prev, phone: e.target.value }))}
            />
          </label>

          <label>
            Subject
            <input
              type="text"
              placeholder="Tournament / Membership / General Enquiry"
              value={contactForm.subject}
              onChange={(e) => setContactForm((prev) => ({ ...prev, subject: e.target.value }))}
              required
            />
          </label>

          <label className="full-width">
            Message
            <textarea
              rows={4}
              placeholder="Type your message or enquiry here..."
              value={contactForm.message}
              onChange={(e) => setContactForm((prev) => ({ ...prev, message: e.target.value }))}
              required
            />
          </label>

          <div className="full-width" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
            <button type="submit" className="primary-btn" disabled={isSendingContact}>
              {isSendingContact ? 'Sending Message...' : 'Send Message'}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
