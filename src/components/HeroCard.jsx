import { useEffect, useState } from 'react';
import { fallbackSports, stats } from '../utils/constants.js';

export default function HeroCard() {
  const [sports, setSports] = useState(fallbackSports);

  useEffect(() => {
    fetch('/api/sports')
      .then((response) => response.json())
      .then(setSports)
      .catch(() => setSports(fallbackSports));
  }, []);

  return (
    <div className="hero-card glass-shine">
      <div className="hero-card-glow" aria-hidden="true" />
      <div className="status-pill">Live Arena Availability</div>
      <div className="booking-grid">
        {sports.map((sport) => (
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

      <div className="hero-floating-badges">
        <span className="floating-badge">🏆 Butwal's #1 Arena</span>
        <span className="floating-badge" style={{ animationDelay: '0.5s' }}>⚡ Instant Booking</span>
        <span className="floating-badge" style={{ animationDelay: '1s' }}>💳 Khalti / eSewa Pay</span>
      </div>
    </div>
  );
}
