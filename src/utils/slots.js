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
  const normalized = ((hour % 24) + 24) % 24;
  const period = (hour >= 12 && hour < 24) ? 'PM' : 'AM';
  const display = normalized % 12 === 0 ? 12 : normalized % 12;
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

export const parseHourFromString = (timeStr) => {
  if (!timeStr) return null;
  const match = timeStr.trim().match(/^(\d{1,2}):\d{2}\s*(AM|PM)$/i);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const period = match[2].toUpperCase();
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  return hour;
};

export const parseSlotRange = (timeSlotLabel) => {
  if (!timeSlotLabel) return null;
  const parts = timeSlotLabel.split('-').map((s) => s.trim());
  if (parts.length !== 2) return null;
  let startHour = parseHourFromString(parts[0]);
  let endHour = parseHourFromString(parts[1]);
  if (startHour === null || endHour === null) return null;
  if (endHour <= startHour) {
    endHour += 24;
  }
  return { startHour, endHour };
};

export const doSlotsOverlap = (rangeA, rangeB) => {
  if (!rangeA || !rangeB) return false;
  return rangeA.startHour < rangeB.endHour && rangeA.endHour > rangeB.startHour;
};

export const calculateAmount = (sport, duration, customRate = null) => {
  const rate = typeof customRate === 'number' && customRate > 0 ? customRate : (SPORT_RATES[sport] || 600);
  const hours = parseDurationHours(duration);
  return rate * hours;
};

export const isBookingActive = (booking) => booking.status !== 'cancelled';

export const getBookedRanges = (bookings, sport, date) =>
  bookings
    .filter((booking) => isBookingActive(booking) && booking.sport === sport && booking.date === date)
    .map((booking) => parseSlotRange(booking.timeSlot))
    .filter(Boolean);

export const getBookedSlots = (bookings, sport, date) =>
  bookings
    .filter((booking) => isBookingActive(booking) && booking.sport === sport && booking.date === date)
    .map((booking) => booking.timeSlot);

export const getSlotAvailability = (bookings, sport, date, duration) => {
  const durationHours = parseDurationHours(duration);
  const slots = generateTimeSlots(durationHours);
  const bookedRanges = getBookedRanges(bookings, sport, date);

  return slots.map((slot) => {
    const slotRange = { startHour: slot.startHour, endHour: slot.endHour };
    const isBooked = bookedRanges.some((bookedRange) => doSlotsOverlap(slotRange, bookedRange));
    return {
      ...slot,
      booked: isBooked,
      available: !isBooked,
    };
  });
};

