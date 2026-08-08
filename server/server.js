import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import Booking from './models/Booking.js';
import User from './models/User.js';
import Contact from './models/Contact.js';
import { hashPassword, verifyPassword } from './utils/auth.js';
import { calculateAmount, generateTimeSlots, parseDurationHours } from './utils/slots.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../frontend/dist');

dotenv.config();

const app = express();
const DEFAULT_PORT = Number(process.env.PORT) || 7001;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@bookmyarena.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const KHALTI_SECRET_KEY = process.env.KHALTI_SECRET_KEY || '';
const KHALTI_PUBLIC_KEY = process.env.KHALTI_PUBLIC_KEY || '';
const PAYMENT_MODE = process.env.PAYMENT_MODE || (KHALTI_SECRET_KEY ? 'khalti' : 'demo');
const DEMO_USER_EMAIL = process.env.DEMO_USER_EMAIL || 'user@bookmyarena.com';
const DEMO_USER_PASSWORD = process.env.DEMO_USER_PASSWORD || 'user123';
const adminSessions = new Map();
const userSessions = new Map();

app.use(cors());
app.use(express.json());

const requireAdmin = (req, res, next) => {
  const authorizationHeader = req.headers.authorization || '';
  const token = authorizationHeader.replace('Bearer ', '');

  if (!token || !adminSessions.has(token)) {
    return res.status(401).json({ message: 'Admin access required.' });
  }

  next();
};

const requireUser = (req, res, next) => {
  const authorizationHeader = req.headers.authorization || '';
  const token = authorizationHeader.replace('Bearer ', '');

  if (!token || !userSessions.has(token)) {
    return res.status(401).json({ message: 'Please log in to continue.' });
  }

  req.user = userSessions.get(token);
  next();
};

const getOptionalUser = (req) => {
  const authorizationHeader = req.headers.authorization || '';
  const token = authorizationHeader.replace('Bearer ', '');
  return token && userSessions.has(token) ? userSessions.get(token) : null;
};

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'BookMyArena API is running' });
});

app.get('/api/sports', (req, res) => {
  res.json([
    {
      name: 'Futsal',
      slug: 'futsal',
      description: 'Premium indoor football turf and match-ready facilities.',
      price: 'NPR 1,800/hr',
      rate: 1800,
      availability: '12 slots available',
    },
    {
      name: 'CricSal',
      slug: 'cricsal',
      description: 'Safe, fast-paced cricket simulation experiences for teams.',
      price: 'NPR 1,500/hr',
      rate: 1500,
      availability: '9 slots available',
    },
    {
      name: 'Snooker',
      slug: 'snooker',
      description: 'Professional snooker tables with tournament-style ambiance.',
      price: 'NPR 800/hr',
      rate: 800,
      availability: '6 slots available',
    },
    {
      name: 'Table Tennis',
      slug: 'table-tennis',
      description: 'Skill-focused table tennis spaces for casual and competitive play.',
      price: 'NPR 600/hr',
      rate: 600,
      availability: '8 slots available',
    },
  ]);
});

app.get('/api/payment/config', (req, res) => {
  res.json({
    mode: PAYMENT_MODE,
    publicKey: KHALTI_PUBLIC_KEY,
    currency: 'NPR',
  });
});

app.get('/api/availability', async (req, res) => {
  try {
    const { sport, date, duration } = req.query;

    if (!sport || !date || !duration) {
      return res.status(400).json({ message: 'Sport, date, and duration are required.' });
    }

    const durationHours = parseDurationHours(duration);
    const slots = generateTimeSlots(durationHours);
    const bookings = await Booking.find({
      sport,
      date,
      status: { $ne: 'cancelled' },
    }).lean();

    const bookedSet = new Set(bookings.map((booking) => booking.timeSlot));
    const availability = slots.map((slot) => ({
      ...slot,
      booked: bookedSet.has(slot.label),
      available: !bookedSet.has(slot.label),
    }));

    const availableCount = availability.filter((slot) => slot.available).length;

    return res.json({
      sport,
      date,
      duration,
      totalSlots: availability.length,
      availableCount,
      slots: availability,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to fetch availability' });
  }
});

const verifyKhaltiPayment = async (token, amount) => {
  const response = await fetch('https://khalti.com/api/v2/payment/verify/', {
    method: 'POST',
    headers: {
      Authorization: `Key ${KHALTI_SECRET_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ token, amount }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || data.error_key || 'Khalti payment verification failed.');
  }

  return data;
};

const verifyPayment = async ({ token, amount, paymentMethod }) => {
  if (paymentMethod === 'demo' || PAYMENT_MODE === 'demo') {
    return {
      verified: true,
      paymentId: `DEMO-${randomUUID().slice(0, 8).toUpperCase()}`,
      paymentMethod: 'demo',
    };
  }

  if (!token || !amount) {
    throw new Error('Payment token and amount are required.');
  }

  if (!KHALTI_SECRET_KEY) {
    throw new Error('Khalti is not configured. Use demo payment mode.');
  }

  const verification = await verifyKhaltiPayment(token, amount);
  const paymentId = verification.idx || verification.transaction_id || randomUUID();

  return {
    verified: true,
    paymentId,
    paymentMethod: 'khalti',
    details: verification,
  };
};

app.post('/api/payments/verify', async (req, res) => {
  try {
    const { token, amount, paymentMethod } = req.body;
    const verification = await verifyPayment({ token, amount, paymentMethod });
    return res.json(verification);
  } catch (error) {
    return res.status(402).json({ message: error.message || 'Payment verification failed.' });
  }
});

app.post('/api/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Admin email and password are required.' });
    }

    if (email !== ADMIN_EMAIL || password !== ADMIN_PASSWORD) {
      return res.status(401).json({ message: 'Invalid admin credentials.' });
    }

    const token = randomUUID();
    adminSessions.set(token, { email, createdAt: new Date().toISOString() });

    return res.json({
      message: 'Admin login successful.',
      token,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to authenticate admin.' });
  }
});

app.post('/api/admin/logout', requireAdmin, async (req, res) => {
  try {
    const authorizationHeader = req.headers.authorization || '';
    const token = authorizationHeader.replace('Bearer ', '');
    adminSessions.delete(token);

    return res.json({ message: 'Admin session cleared.' });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to logout admin.' });
  }
});

app.get('/api/admin/summary', requireAdmin, async (req, res) => {
  try {
    const bookings = await Booking.find().lean();

    const sportCounts = bookings.reduce((accumulator, booking) => {
      accumulator[booking.sport] = (accumulator[booking.sport] || 0) + 1;
      return accumulator;
    }, {});

    const topSport = Object.entries(sportCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

    return res.json({
      totalBookings: bookings.length,
      uniqueSports: Object.keys(sportCounts).length,
      topSport,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to fetch admin summary' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Name, email, phone, and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      phone,
      passwordHash,
    });

    const token = randomUUID();
    userSessions.set(token, {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
    });

    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to create account.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isValid = await verifyPassword(password, user.passwordHash);

    if (!isValid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = randomUUID();
    userSessions.set(token, {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
    });

    return res.json({
      message: 'Login successful.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to authenticate user.' });
  }
});

app.post('/api/auth/logout', requireUser, async (req, res) => {
  try {
    const authorizationHeader = req.headers.authorization || '';
    const token = authorizationHeader.replace('Bearer ', '');
    userSessions.delete(token);

    return res.json({ message: 'Logged out successfully.' });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to logout.' });
  }
});

app.get('/api/auth/me', requireUser, async (req, res) => {
  return res.json({ user: req.user });
});

app.get('/api/bookings/mine', requireUser, async (req, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .lean();

    return res.json(bookings);
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to fetch your bookings.' });
  }
});

app.get('/api/bookings', requireAdmin, async (req, res) => {
  try {
    const { sport, status, search } = req.query;
    const filters = {};

    if (sport) {
      filters.sport = { $regex: sport, $options: 'i' };
    }

    if (status && status !== 'all') {
      filters.status = status;
    }

    if (search) {
      filters.$or = [
        { customerName: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { sport: { $regex: search, $options: 'i' } },
      ];
    }

    const bookings = await Booking.find(filters).sort({ createdAt: -1 }).lean();
    return res.json(bookings);
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to fetch bookings' });
  }
});

app.delete('/api/bookings/:id', requireAdmin, async (req, res) => {
  try {
    const booking = await Booking.findByIdAndDelete(req.params.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    return res.json({ message: 'Booking deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to delete booking' });
  }
});

app.patch('/api/bookings/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;

    if (!['pending', 'approved', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid booking status.' });
    }

    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    return res.json({ message: 'Booking status updated successfully', booking });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to update booking status' });
  }
});

app.post('/api/bookings', async (req, res) => {
  try {
    const {
      customerName,
      phone,
      sport,
      date,
      timeSlot,
      duration,
      notes,
      paymentToken,
      paymentMethod,
      amount,
    } = req.body;

    if (!customerName || !phone || !sport || !date || !timeSlot || !duration) {
      return res.status(400).json({ message: 'Please fill in all required booking details.' });
    }

    if (!paymentToken) {
      return res.status(402).json({ message: 'Payment is required before confirming a booking.' });
    }

    const expectedAmount = calculateAmount(sport, duration);

    if (Number(amount) !== expectedAmount) {
      return res.status(400).json({ message: 'Booking amount does not match the selected sport and duration.' });
    }

    const verification = await verifyPayment({
      token: paymentToken,
      amount: expectedAmount * 100,
      paymentMethod: paymentMethod || PAYMENT_MODE,
    });

    if (!verification.verified) {
      return res.status(402).json({ message: 'Payment could not be verified.' });
    }

    const existingBooking = await Booking.findOne({
      sport,
      date,
      timeSlot,
      status: { $ne: 'cancelled' },
    }).lean();

    if (existingBooking) {
      return res.status(409).json({
        message: 'This time slot is already reserved. Please choose another available time slot.',
      });
    }

    const currentUser = getOptionalUser(req);

    const booking = await Booking.create({
      customerName,
      phone,
      sport,
      date,
      timeSlot,
      duration,
      notes,
      amount: expectedAmount,
      paymentMethod: verification.paymentMethod || paymentMethod || PAYMENT_MODE,
      paymentStatus: 'paid',
      paymentId: verification.paymentId,
      paymentToken,
      status: 'approved',
      userId: currentUser?.id || null,
    });

    return res.status(201).json({
      message: 'Booking confirmed and payment received successfully.',
      booking,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Booking failed' });
  }
});

app.use(express.static(distPath));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }

  res.sendFile(path.join(distPath, 'index.html'), (error) => {
    if (error) {
      next(error);
    }
  });
});

const startServer = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/bookmyarena');
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
  }

  app.listen(DEFAULT_PORT, () => {
    console.log(`Server running on http://localhost:${DEFAULT_PORT}`);
  }).on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${DEFAULT_PORT} is already in use. Stop the other process or set PORT in .env.`);
    } else {
      console.error('Server error:', error.message);
    }
    process.exit(1);
  });
};

startServer();
