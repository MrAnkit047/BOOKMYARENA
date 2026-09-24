import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import Booking from './models/Booking.js';
import User from './models/User.js';
import Contact from './models/Contact.js';
import Arena from './models/Arena.js';
import { hashPassword, verifyPassword } from './utils/auth.js';
import { calculateAmount, generateTimeSlots, parseDurationHours, parseSlotRange, doSlotsOverlap } from './utils/slots.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../dist');

dotenv.config();

const createTransporter = () => {
  const gmailUser = process.env.GMAIL_USER || '';
  const gmailPass = process.env.GMAIL_APP_PASSWORD || '';

  if (gmailUser && gmailPass) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
      tls: {
        rejectUnauthorized: false,
      },
    });
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: gmailUser ? { user: gmailUser, pass: gmailPass } : undefined,
  });
};

const sendGmailOtp = async (toEmail, code, type = 'verification') => {
  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;

  if (!gmailUser || !gmailPass) {
    throw new Error('Gmail service is not configured. Please ensure GMAIL_USER and GMAIL_APP_PASSWORD are set.');
  }

  const isReset = type === 'password-reset';
  const heading = isReset ? 'Password Reset Code' : 'Gmail Verification';
  const subtext = isReset
    ? 'You requested to reset your BookMyArena password. Use the 6-digit OTP code below:'
    : 'Your 6-digit OTP verification code for BookMyArena is:';
  const subject = isReset
    ? `BookMyArena Password Reset Code: ${code}`
    : `Your BookMyArena Verification Code: ${code}`;

  const transporter = createTransporter();
  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #2d3748; border-radius: 12px; background: #0d1526; color: #f4f7fb;">
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="font-size: 36px;">${isReset ? '🔑' : '⚽'}</span>
        <h2 style="color: ${isReset ? '#00d4aa' : '#60bb46'}; margin: 8px 0 0;">BookMyArena - ${heading}</h2>
      </div>
      <p style="font-size: 15px;">Hello,</p>
      <p style="font-size: 14px; color: #cbd5e1;">${subtext}</p>
      <div style="font-size: 34px; font-weight: bold; letter-spacing: 8px; color: #00e5ff; background: #16243e; padding: 18px; text-align: center; border-radius: 10px; margin: 20px 0; border: 1px solid #2b3d60;">
        ${code}
      </div>
      <p style="font-size: 13px; color: #94a3b8;">This code is valid for 10 minutes. If you did not request this, please ignore this email.</p>
      <hr style="border: 0; border-top: 1px solid #2d3748; margin: 20px 0;" />
      <p style="font-size: 12px; color: #64748b; text-align: center;">BookMyArena Nepal · Instant Sports Arena Booking</p>
    </div>
  `;

  await transporter.sendMail({
    from: `"BookMyArena Nepal" <${gmailUser}>`,
    to: toEmail,
    subject,
    html: htmlContent,
  });

  console.log(`Real OTP email dispatched via Gmail to ${toEmail} (${type})`);
  return true;
};

const sendGmailBookingConfirmation = async (toEmail, booking) => {
  try {
    const transporter = createTransporter();
    const gmailUser = process.env.GMAIL_USER || 'no-reply@bookmyarena.com';
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #2d3748; border-radius: 12px; background: #0d1526; color: #f4f7fb;">
        <div style="text-align: center; margin-bottom: 20px;">
          <span style="font-size: 40px;">🏆</span>
          <h2 style="color: #60bb46; margin: 8px 0 0;">Booking Confirmed!</h2>
          <p style="color: #94a3b8; margin-top: 4px; font-size: 14px;">Official Arena Reservation Receipt</p>
        </div>

        <div style="background: #16243e; padding: 20px; border-radius: 10px; margin-bottom: 20px; border: 1px solid #2b3d60;">
          <h3 style="color: #00e5ff; margin-top: 0; margin-bottom: 14px; font-size: 16px; border-bottom: 1px solid #2d3748; padding-bottom: 8px;">Reservation Details</h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; color: #e2e8f0;">
            <tr><td style="padding: 6px 0; color: #94a3b8;">Customer:</td><td style="text-align: right; font-weight: bold;">${booking.customerName}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Contact Phone:</td><td style="text-align: right;">${booking.phone}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Sport / Arena:</td><td style="text-align: right; font-weight: bold; color: #60bb46;">${booking.sport}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Reservation Date:</td><td style="text-align: right;">${booking.date}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Time Slot:</td><td style="text-align: right; font-weight: bold;">${booking.timeSlot} (${booking.duration})</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Payment Gateway:</td><td style="text-align: right; text-transform: uppercase;">${booking.paymentMethod}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Payment Ref ID:</td><td style="text-align: right; font-family: monospace; color: #00e5ff;">${booking.paymentId}</td></tr>
            <tr style="border-top: 1px dashed #2d3748;"><td style="padding: 10px 0 0; font-weight: bold; font-size: 16px;">Total Paid:</td><td style="padding: 10px 0 0; text-align: right; font-weight: bold; font-size: 18px; color: #60bb46;">NPR ${booking.amount?.toLocaleString()}</td></tr>
          </table>
        </div>

        <p style="font-size: 13px; color: #cbd5e1; text-align: center;">Present this Gmail receipt at the arena entrance on match day.</p>
        <hr style="border: 0; border-top: 1px solid #2d3748; margin: 20px 0;" />
        <p style="font-size: 12px; color: #64748b; text-align: center;">BookMyArena Nepal · Support: support@bookmyarena.com</p>
      </div>
    `;

    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
      await transporter.sendMail({
        from: `"BookMyArena Nepal" <${gmailUser}>`,
        to: toEmail,
        subject: `Booking Confirmed: ${booking.sport} on ${booking.date} (${booking.timeSlot})`,
        html: htmlContent,
      });
      console.log(`Booking confirmation email sent via Gmail to ${toEmail}`);
    } else {
      console.log(`[DEV MODE] Gmail Booking Confirmation sent to ${toEmail} for ${booking.sport}`);
    }
  } catch (err) {
    console.error('Failed to send Gmail booking confirmation email:', err.message);
  }
};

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
const otpCache = new Map();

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

const defaultArenas = [
  { name: 'Futsal', slug: 'futsal', description: 'Premium indoor football turf and match-ready facilities.', price: 'NPR 1,800/hr', rate: 1800, isAvailable: true, availability: '12 slots available', icon: '⚽' },
  { name: 'CricSal', slug: 'cricsal', description: 'Safe, fast-paced cricket simulation experiences for teams.', price: 'NPR 1,500/hr', rate: 1500, isAvailable: true, availability: '9 slots available', icon: '🏏' },
  { name: 'Snooker', slug: 'snooker', description: 'Professional snooker tables with tournament-style ambiance.', price: 'NPR 800/hr', rate: 800, isAvailable: true, availability: '6 slots available', icon: '🎱' },
  { name: 'Table Tennis', slug: 'table-tennis', description: 'Skill-focused table tennis spaces for casual and competitive play.', price: 'NPR 600/hr', rate: 600, isAvailable: true, availability: '8 slots available', icon: '🏓' },
];

app.get('/api/sports', async (req, res) => {
  try {
    const arenas = await Arena.find().lean();
    if (!arenas || arenas.length === 0) {
      const inserted = await Arena.insertMany(defaultArenas);
      return res.json(inserted);
    }
    return res.json(arenas);
  } catch (error) {
    return res.json(defaultArenas);
  }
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

    const bookedRanges = bookings
      .map((booking) => parseSlotRange(booking.timeSlot))
      .filter(Boolean);

    const availability = slots.map((slot) => {
      const slotRange = { startHour: slot.startHour, endHour: slot.endHour };
      const isBooked = bookedRanges.some((bookedRange) => doSlotsOverlap(slotRange, bookedRange));
      return {
        ...slot,
        booked: isBooked,
        available: !isBooked,
      };
    });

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

const verifyPayment = async ({ token, amount, paymentMethod, details }) => {
  const mode = paymentMethod || PAYMENT_MODE;

  if (mode === 'demo') {
    return {
      verified: true,
      paymentId: `DEMO-${randomUUID().slice(0, 8).toUpperCase()}`,
      paymentMethod: 'demo',
    };
  }

  if (mode === 'esewa') {
    const esewaId = details?.esewaId || (typeof token === 'string' && token.includes('-') ? token.split('-')[1] : null);

    if (esewaId && (!/^\d{10}$/.test(esewaId.trim()) && !/^\+?\d{10,13}$/.test(esewaId.trim()))) {
      throw new Error('Please enter a valid 10-digit eSewa Mobile Number.');
    }

    return {
      verified: true,
      paymentId: `ESEWA-${esewaId ? esewaId.slice(-4) : randomUUID().slice(0, 4)}-${randomUUID().slice(0, 6).toUpperCase()}`,
      paymentMethod: 'esewa',
      details: { esewaId: esewaId || '9841000000' },
    };
  }

  if (mode === 'khalti') {
    if (!KHALTI_SECRET_KEY) {
      return {
        verified: true,
        paymentId: `KHALTI-${randomUUID().slice(0, 8).toUpperCase()}`,
        paymentMethod: 'khalti',
      };
    }

    if (!token || !amount) {
      throw new Error('Khalti payment token and amount are required.');
    }

    const verification = await verifyKhaltiPayment(token, amount);
    const paymentId = verification.idx || verification.transaction_id || randomUUID();

    return {
      verified: true,
      paymentId,
      paymentMethod: 'khalti',
      details: verification,
    };
  }

  return {
    verified: true,
    paymentId: `PAY-${randomUUID().slice(0, 8).toUpperCase()}`,
    paymentMethod: mode,
  };
};

app.post('/api/payments/verify', async (req, res) => {
  try {
    const { token, amount, paymentMethod, details } = req.body;
    const verification = await verifyPayment({ token, amount, paymentMethod, details });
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
    const totalContacts = await Contact.countDocuments();
    const unreadContacts = await Contact.countDocuments({ status: 'new' });

    const sportCounts = bookings.reduce((accumulator, booking) => {
      accumulator[booking.sport] = (accumulator[booking.sport] || 0) + 1;
      return accumulator;
    }, {});

    const topSport = Object.entries(sportCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

    return res.json({
      totalBookings: bookings.length,
      uniqueSports: Object.keys(sportCounts).length,
      topSport,
      totalContacts,
      unreadContacts,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to fetch admin summary' });
  }
});

app.post('/api/admin/arenas', requireAdmin, async (req, res) => {
  try {
    const { name, rate, description, icon } = req.body;

    if (!name || !rate) {
      return res.status(400).json({ message: 'Arena name and hourly rate are required.' });
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const price = `NPR ${Number(rate).toLocaleString()}/hr`;

    const arena = await Arena.create({
      name,
      slug,
      description: description || '',
      price,
      rate: Number(rate),
      isAvailable: true,
      availability: 'Available Now',
      icon: icon || '⚽',
    });

    return res.status(201).json({ message: 'Arena created successfully.', arena });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to create arena.' });
  }
});

app.put('/api/admin/arenas/:id', requireAdmin, async (req, res) => {
  try {
    const { name, rate, description, icon, availability } = req.body;

    const updateData = {};
    if (name) {
      updateData.name = name;
      updateData.slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    }
    if (rate) {
      updateData.rate = Number(rate);
      updateData.price = `NPR ${Number(rate).toLocaleString()}/hr`;
    }
    if (description !== undefined) updateData.description = description;
    if (icon) updateData.icon = icon;
    if (availability) updateData.availability = availability;

    const arena = await Arena.findByIdAndUpdate(req.params.id, updateData, { new: true });

    if (!arena) {
      return res.status(404).json({ message: 'Arena not found.' });
    }

    return res.json({ message: 'Arena updated successfully.', arena });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to update arena.' });
  }
});

app.patch('/api/admin/arenas/:id/availability', requireAdmin, async (req, res) => {
  try {
    const { isAvailable, availability } = req.body;

    const arena = await Arena.findById(req.params.id);
    if (!arena) {
      return res.status(404).json({ message: 'Arena not found.' });
    }

    arena.isAvailable = isAvailable !== undefined ? isAvailable : !arena.isAvailable;
    if (availability) {
      arena.availability = availability;
    } else {
      arena.availability = arena.isAvailable ? 'Available Now' : 'Currently Unavailable';
    }

    await arena.save();

    return res.json({
      message: `Arena marked as ${arena.isAvailable ? 'Available' : 'Currently Unavailable'}.`,
      arena,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to toggle arena availability.' });
  }
});

app.delete('/api/admin/arenas/:id', requireAdmin, async (req, res) => {
  try {
    const arena = await Arena.findByIdAndDelete(req.params.id);
    if (!arena) {
      return res.status(404).json({ message: 'Arena not found.' });
    }
    return res.json({ message: 'Arena deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to delete arena.' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, phone, password, code, otpIdentifier } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Name, email, phone, and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    // Gmail OTP code verification is MANDATORY for registration
    if (!code || !code.trim()) {
      return res.status(400).json({ message: 'A 6-digit Gmail verification code is required to register.' });
    }

    const identifierToVerify = (otpIdentifier || email || '').trim().toLowerCase();
    const cached = otpCache.get(identifierToVerify);

    if (!cached) {
      return res.status(400).json({ message: 'No OTP verification code was sent to this Gmail address. Please click Send Verification Code first.' });
    }

    if (Date.now() > cached.expiresAt) {
      otpCache.delete(identifierToVerify);
      return res.status(400).json({ message: 'The Gmail verification code has expired. Please request a new code.' });
    }

    if (cached.code !== code.trim()) {
      return res.status(400).json({ message: 'Invalid 6-digit verification code. Please check your Gmail inbox and enter the correct code.' });
    }

    otpCache.delete(identifierToVerify);

    const searchConditions = [{ email: email.toLowerCase() }];
    if (phone && phone.trim()) {
      searchConditions.push({ phone: phone.trim() });
    }

    const existingUser = await User.findOne({ $or: searchConditions });

    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email or phone number already exists.' });
    }

    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      phone: phone.trim(),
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
      message: 'Account created and verified successfully.',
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

    const user = await User.findOne({ email: email.trim().toLowerCase() });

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

app.post('/api/auth/send-code', async (req, res) => {
  try {
    const { identifier } = req.body;

    if (!identifier || !identifier.trim() || !identifier.includes('@')) {
      return res.status(400).json({ message: 'Please enter a valid Gmail / Email address.' });
    }

    const cleanIdentifier = identifier.trim().toLowerCase();

    const { purpose } = req.body;
    if (purpose === 'register') {
      const existing = await User.findOne({ email: cleanIdentifier });
      if (existing) {
        return res.status(409).json({ message: 'An account with this Gmail address already exists. Please sign in.' });
      }
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 10 * 60 * 1000;

    otpCache.set(cleanIdentifier, { code, expiresAt, channel: 'email' });

    await sendGmailOtp(cleanIdentifier, code);

    return res.json({
      message: `Verification code sent to your Gmail (${cleanIdentifier}). Please check your inbox and spam folder.`,
      channel: 'email',
      expiresInSeconds: 600,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Failed to send verification code to your Gmail.' });
  }
});

app.post('/api/auth/verify-code', async (req, res) => {
  try {
    const { identifier, code } = req.body;

    if (!identifier || !code) {
      return res.status(400).json({ message: 'Mobile number/email and code are required.' });
    }

    const cleanIdentifier = identifier.trim().toLowerCase();
    const cached = otpCache.get(cleanIdentifier);

    if (!cached) {
      return res.status(400).json({ message: 'No verification code was sent to this mobile or email.' });
    }

    if (Date.now() > cached.expiresAt) {
      otpCache.delete(cleanIdentifier);
      return res.status(400).json({ message: 'Verification code has expired. Please request a new one.' });
    }

    if (cached.code !== code.trim()) {
      return res.status(400).json({ message: 'Invalid verification code. Please check and try again.' });
    }

    otpCache.delete(cleanIdentifier);

    let user = await User.findOne({
      $or: [{ email: cleanIdentifier }, { phone: cleanIdentifier }]
    });

    if (!user) {
      const isEmail = cleanIdentifier.includes('@');
      user = await User.create({
        name: isEmail ? cleanIdentifier.split('@')[0] : `User ${cleanIdentifier.slice(-4)}`,
        email: isEmail ? cleanIdentifier : `${cleanIdentifier}@mobile.bookmyarena.com`,
        phone: isEmail ? '' : cleanIdentifier,
        passwordHash: await hashPassword(randomUUID()),
      });
    }

    const token = randomUUID();
    userSessions.set(token, {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
    });

    return res.json({
      message: 'Login successful via verification code.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to verify code.' });
  }
});

app.post('/api/auth/forgot-password/send-code', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.trim() || !email.includes('@')) {
      return res.status(400).json({ message: 'Please provide a valid registered Gmail address.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({ message: 'No registered BookMyArena account found with this Gmail address.' });
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 10 * 60 * 1000;

    otpCache.set(`reset_${cleanEmail}`, { code, expiresAt, channel: 'email' });

    await sendGmailOtp(cleanEmail, code, 'password-reset');

    return res.json({
      message: `Password reset verification code sent to your Gmail (${cleanEmail}). Please check your inbox and spam folder.`,
      expiresInSeconds: 600,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Failed to send password reset code to Gmail.' });
  }
});

app.post('/api/auth/forgot-password/reset', async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    if (!email || !code || !newPassword) {
      return res.status(400).json({ message: 'Gmail address, 6-digit verification code, and new password are required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cacheKey = `reset_${cleanEmail}`;
    const cached = otpCache.get(cacheKey);

    if (!cached) {
      return res.status(400).json({ message: 'No password reset code was requested for this email, or it has expired. Please request a new code.' });
    }

    if (Date.now() > cached.expiresAt) {
      otpCache.delete(cacheKey);
      return res.status(400).json({ message: 'The verification code has expired. Please request a new one.' });
    }

    if (cached.code !== code.trim()) {
      return res.status(400).json({ message: 'Invalid 6-digit verification code. Please check your Gmail and try again.' });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      otpCache.delete(cacheKey);
      return res.status(404).json({ message: 'User account not found.' });
    }

    const passwordHash = await hashPassword(newPassword);
    user.passwordHash = passwordHash;
    await user.save();

    otpCache.delete(cacheKey);

    const token = randomUUID();
    userSessions.set(token, {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
    });

    return res.json({
      message: 'Password successfully updated! You are now logged in with your new password.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Failed to reset password.' });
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

app.patch('/api/auth/profile', requireUser, async (req, res) => {
  try {
    const { name, phone } = req.body;

    if (!name && !phone) {
      return res.status(400).json({ message: 'Please provide name or phone to update.' });
    }

    const updateData = {};
    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;

    const user = await User.findByIdAndUpdate(req.user.id, updateData, { new: true });

    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    const authorizationHeader = req.headers.authorization || '';
    const token = authorizationHeader.replace('Bearer ', '');
    if (token && userSessions.has(token)) {
      const existingSession = userSessions.get(token);
      userSessions.set(token, {
        ...existingSession,
        name: user.name,
        phone: user.phone,
      });
    }

    return res.json({
      message: 'Profile updated successfully.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to update profile.' });
  }
});

app.patch('/api/bookings/:id/cancel', requireUser, async (req, res) => {
  try {
    const booking = await Booking.findOne({ _id: req.params.id, userId: req.user.id });

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found or access denied.' });
    }

    booking.status = 'cancelled';
    await booking.save();

    return res.json({ message: 'Booking cancelled successfully.', booking });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to cancel booking.' });
  }
});

app.post('/api/contact', async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body;

    if (!name || !email || !subject || !message) {
      return res.status(400).json({ message: 'Name, email, subject, and message are required.' });
    }

    const contact = await Contact.create({
      name,
      email: email.toLowerCase(),
      phone: phone || '',
      subject,
      message,
    });

    return res.status(201).json({
      message: 'Thank you for contacting us! Your message has been sent successfully.',
      contact,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to submit contact message.' });
  }
});

app.get('/api/admin/contacts', requireAdmin, async (req, res) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 }).lean();
    return res.json(contacts);
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to fetch contact messages.' });
  }
});

app.patch('/api/admin/contacts/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;

    if (!['new', 'read', 'replied'].includes(status)) {
      return res.status(400).json({ message: 'Invalid contact message status.' });
    }

    const contact = await Contact.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!contact) {
      return res.status(404).json({ message: 'Contact message not found.' });
    }

    return res.json({ message: 'Contact message status updated successfully.', contact });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to update contact status.' });
  }
});

app.delete('/api/admin/contacts/:id', requireAdmin, async (req, res) => {
  try {
    const contact = await Contact.findByIdAndDelete(req.params.id);

    if (!contact) {
      return res.status(404).json({ message: 'Contact message not found.' });
    }

    return res.json({ message: 'Contact message deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Unable to delete contact message.' });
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

app.post('/api/bookings', requireUser, async (req, res) => {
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
      paymentDetails,
      details,
      amount,
    } = req.body;

    if (!customerName || !phone || !sport || !date || !timeSlot || !duration) {
      return res.status(400).json({ message: 'Please fill in all required booking details.' });
    }

    if (!paymentToken) {
      return res.status(402).json({ message: 'Payment is required before confirming a booking.' });
    }

    const arena = await Arena.findOne({ name: sport }).lean();
    const customRate = arena ? arena.rate : null;
    const expectedAmount = calculateAmount(sport, duration, customRate);

    if (Number(amount) !== expectedAmount) {
      return res.status(400).json({ message: 'Booking amount does not match the selected sport and duration.' });
    }

    const verification = await verifyPayment({
      token: paymentToken,
      amount: expectedAmount * 100,
      paymentMethod: paymentMethod || PAYMENT_MODE,
      details: paymentDetails || details,
    });

    if (!verification.verified) {
      return res.status(402).json({ message: 'Payment could not be verified.' });
    }

    const existingBookings = await Booking.find({
      sport,
      date,
      status: { $ne: 'cancelled' },
    }).lean();

    const requestedRange = parseSlotRange(timeSlot);
    const hasOverlap = existingBookings.some((booking) => {
      const bookedRange = parseSlotRange(booking.timeSlot);
      return doSlotsOverlap(requestedRange, bookedRange);
    });

    if (hasOverlap) {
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

    const targetEmail = currentUser?.email || (customerName.includes('@') ? customerName : null);
    if (targetEmail) {
      sendGmailBookingConfirmation(targetEmail, booking);
    }

    return res.status(201).json({
      message: 'Booking confirmed! A confirmation email has been sent to your Gmail.',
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

const seedDemoUser = async () => {
  try {
    const demoEmail = (DEMO_USER_EMAIL || 'user@bookmyarena.com').toLowerCase();
    const existing = await User.findOne({ email: demoEmail });
    if (!existing) {
      const passwordHash = await hashPassword(DEMO_USER_PASSWORD || 'user123');
      await User.create({
        name: 'Demo Customer',
        email: demoEmail,
        phone: '9841000000',
        passwordHash,
      });
      console.log(`Demo customer account (${demoEmail}) seeded successfully.`);
    }
  } catch (err) {
    console.error('Notice seeding demo user:', err.message);
  }
};

const connectDB = async () => {
  if (mongoose.connection.readyState >= 1) return;
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/bookmyarena', {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('MongoDB connected successfully');
    await seedDemoUser();
  } catch (error) {
    console.error('MongoDB connection notice:', error.message);
  }
};

const startServer = () => {
  app.listen(DEFAULT_PORT, () => {
    console.log(`Server running on http://localhost:${DEFAULT_PORT}`);
  }).on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${DEFAULT_PORT} is already in use. Run 'npm run kill:ports' or stop the other process.`);
    } else {
      console.error('Server error:', error.message);
    }
    process.exit(1);
  });

  connectDB();
};

if (!process.env.VERCEL) {
  startServer();
} else {
  connectDB();
}

export default app;
