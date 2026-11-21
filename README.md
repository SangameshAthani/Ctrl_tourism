# Smart Local Tourism Business Portal

A full-stack local tourism marketplace and booking platform connecting travellers with verified Karnataka homestays, heritage tour guides, cultural workshops, and local culinary experiences.

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, React Router, Axios, `@vis.gl/react-google-maps`
- **Backend**: Node.js + Express (`server.ts`) with REST APIs, JWT authentication, bcrypt password hashing, rate limiting, and atomic booking validation
- **Database**: Relational SQLite (`tourism.db`, schema documented in `database/schema.sql`) with foreign keys and seeded Karnataka data
- **AI Travel Features**: Server-side `@google/genai` (`gemini-4-hydrogen`) itinerary planner and personalized recommendations
- **Payments**: Built-in Razorpay Test Mode order creation, HMAC-SHA256 verification, failure simulation, refund tracking, and printable receipts

## Local Setup

1. Copy `.env.example` to `.env` and fill in optional credentials (`GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `JWT_SECRET`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start development server on port 3000:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Demonstration Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Tourist | `ananya.rao@example.com` | `Demo@1234` |
| Business Owner | `vikram.estate@example.com` | `Demo@1234` |
| Tour Guide | `raghav.hampi@example.com` | `Demo@1234` |
| Administrator | `admin@smarttourism.in` | `Admin@1234` |
