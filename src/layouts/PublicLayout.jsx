import { Link, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import HeroCard from '../components/HeroCard.jsx';

export default function PublicLayout() {
  const [navScrolled, setNavScrolled] = useState(false);
  const location = useLocation();
  const { isUserAuthenticated } = useAuth();
  const isHome = location.pathname === '/';

  useEffect(() => {
    const handleScroll = () => setNavScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (sectionId) => {
    if (location.pathname !== '/') {
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="app-shell public-shell">
      <div className="ambient-orb ambient-orb-1" aria-hidden="true" />
      <div className="ambient-orb ambient-orb-2" aria-hidden="true" />
      <div className="ambient-orb ambient-orb-3" aria-hidden="true" />

      <header className={`hero ${isHome ? '' : 'hero-compact'}`}>
        <nav className={`nav ${navScrolled ? 'scrolled' : ''}`}>
          <div className="nav-inner">
            <Link to="/" className="brand">
              <span className="brand-badge">
                <span className="brand-badge-inner">B</span>
              </span>
              <div className="brand-text">
                <span className="brand-name">BookMyArena</span>
                <span className="brand-tagline">Butwal Sports</span>
              </div>
            </Link>
            <div className="nav-links">
              <Link to="/" className={`link-button ${location.pathname === '/' ? 'active' : ''}`}>Home</Link>
              <Link
                to="/#booking"
                className="link-button"
                onClick={(event) => {
                  if (location.pathname === '/') {
                    event.preventDefault();
                    scrollToSection('booking');
                  }
                }}
              >
                Booking
              </Link>
              {isUserAuthenticated ? (
                <Link to="/dashboard" className={`link-button ${location.pathname.startsWith('/dashboard') ? 'active' : ''}`}>My Bookings</Link>
              ) : (
                <Link to="/login" className={`link-button ${location.pathname === '/login' ? 'active' : ''}`}>Login</Link>
              )}
            </div>
            <Link to="/#booking" className="nav-cta" onClick={(event) => {
              if (location.pathname === '/') {
                event.preventDefault();
                scrollToSection('booking');
              }
            }}>
              <span>Book Now</span>
            </Link>
          </div>
        </nav>

        {isHome && (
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
                <Link to="/#booking" className="primary-btn" onClick={(event) => {
                  event.preventDefault();
                  scrollToSection('booking');
                }}>Explore Venues</Link>
                {!isUserAuthenticated && (
                  <Link to="/register" className="secondary-btn">Create Account</Link>
                )}
              </div>
              <div className="hero-badges">
                <span>⚡ Fast booking</span>
                <span>💳 Khalti payments</span>
                <span>📍 Local Butwal focus</span>
              </div>
            </div>
            <HeroCard />
          </div>
        )}
      </header>

      <main className="main-content view-home">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div>
          <strong>BookMyArena</strong> — Indoor sports booking for Butwal, Nepal
        </div>
        <div className="footer-links">
          <Link to="/">Home</Link>
          <Link to="/#booking">Book</Link>
          {isUserAuthenticated ? (
            <Link to="/dashboard">Dashboard</Link>
          ) : (
            <Link to="/login">Login</Link>
          )}
          <Link to="/admin/login" className="footer-admin-link">Admin</Link>
        </div>
      </footer>
    </div>
  );
}
