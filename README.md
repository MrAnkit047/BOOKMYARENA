# BookMyArena

A modern indoor sports booking website for Butwal, Nepal.

## Tech stack
- Frontend: React + Vite + CSS
- Backend: Express.js + Node.js
- Database: MongoDB + Mongoose

## Local setup
1. Install dependencies with `npm install`
2. Copy `.env.example` to `.env`
3. Ensure MongoDB is running locally:
   - Windows: service name is `MongoDB` — start with `net start MongoDB` or from Services
   - Connection string: `mongodb://127.0.0.1:27017/bookmyarena`
4. Start the application with `npm run dev`

## Project ports
- Frontend (dev): `http://localhost:5173`
- API / production app: `http://localhost:7001`

## Admin access
- Email: `admin@bookmyarena.com`
- Password: `admin123`

## Payments
- **Demo mode** (default): Simulated payment for local development
- **Khalti** (production): Add keys to `.env`:
  ```
  PAYMENT_MODE=khalti
  KHALTI_PUBLIC_KEY=your_public_key
  KHALTI_SECRET_KEY=your_secret_key
  ```
- Pricing: Futsal NPR 1,800/hr · CricSal NPR 1,500/hr · Snooker NPR 800/hr · Table Tennis NPR 600/hr

## Production build
- `npm run start:prod` — builds the frontend and starts the full app on one port
- Or run separately: `npm run build` then `npm start`

## Included features
- Public landing page for Butwal arena booking
- Booking form with slot availability validation
- Admin dashboard summary and booking status actions
- Approved and cancelled booking management flow
