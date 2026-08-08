export const ARENA_OPEN = 6;
export const ARENA_CLOSE = 22;

export const SPORT_RATES = {
  Futsal: 1800,
  CricSal: 1500,
  Snooker: 800,
  'Table Tennis': 600,
};

export const parseDurationHours = (duration) => {
  const match = String(duration).match(/(\d+)/);
  return match ? Number(match[1]) : 2;
};

export const formatHour = (hour) => {
  const period = hour >= 12 ? 'PM' : 'AM';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:00 ${period}`;
};

export const formatTimeRange = (startHour, durationHours) => {
  const endHour = startHour + durationHours;
  return `${formatHour(startHour)} - ${formatHour(endHour)}`;
};

const getPeriod = (startHour) => {
  if (startHour < 12) return 'Morning';
  if (startHour < 17) return 'Afternoon';
  if (startHour < 20) return 'Evening';
  return 'Night';
};

export const generateTimeSlots = (durationHours) => {
  const slots = [];

  for (let start = ARENA_OPEN; start + durationHours <= ARENA_CLOSE; start += durationHours) {
    slots.push({
      id: `${start}-${start + durationHours}`,
      label: formatTimeRange(start, durationHours),
      startHour: start,
      endHour: start + durationHours,
      period: getPeriod(start),
    });
  }

  return slots;
};

export const calculateAmount = (sport, duration) => {
  const rate = SPORT_RATES[sport] || 600;
  const hours = parseDurationHours(duration);
  return rate * hours;
};

export const isBookingActive = (booking) => booking.status !== 'cancelled';

export const getBookedSlots = (bookings, sport, date) =>
  bookings
    .filter((booking) => isBookingActive(booking) && booking.sport === sport && booking.date === date)
    .map((booking) => booking.timeSlot);

export const getSlotAvailability = (bookings, sport, date, duration) => {
  const durationHours = parseDurationHours(duration);
  const slots = generateTimeSlots(durationHours);
  const bookedSet = new Set(getBookedSlots(bookings, sport, date));

  return slots.map((slot) => ({
    ...slot,
    booked: bookedSet.has(slot.label),
    available: !bookedSet.has(slot.label),
  }));
};
