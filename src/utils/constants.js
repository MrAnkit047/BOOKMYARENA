import { todayString } from './format.js';

export const initialForm = {
  customerName: '',
  phone: '',
  sport: 'Futsal',
  date: todayString(),
  timeSlot: '',
  duration: '2 hours',
  notes: '',
};

export const features = [
  'Instant slot booking',
  'Owner-friendly management dashboard',
  'Real-time availability visibility',
  'Built for Butwal sports communities',
];

export const stats = [
  { value: '4+', label: 'Indoor sports' },
  { value: '24/7', label: 'Booking access' },
  { value: '100%', label: 'Digital reservation flow' },
];

export const durations = ['1 hour', '2 hours', '3 hours', '4 hours'];

export const fallbackSports = [
  { name: 'Futsal', slug: 'futsal', description: 'Premium indoor football turf and match-ready facilities.', price: 'NPR 1,800/hr', availability: '12 slots available' },
  { name: 'CricSal', slug: 'cricsal', description: 'Safe, fast-paced cricket simulation experiences for teams.', price: 'NPR 1,500/hr', availability: '9 slots available' },
  { name: 'Snooker', slug: 'snooker', description: 'Professional snooker tables with tournament-style ambiance.', price: 'NPR 800/hr', availability: '6 slots available' },
  { name: 'Table Tennis', slug: 'table-tennis', description: 'Skill-focused table tennis spaces for casual and competitive play.', price: 'NPR 600/hr', availability: '8 slots available' },
];
