import 'dotenv/config';
import crypto from 'crypto';
import http from 'http';
import path from 'path';
import express from 'express';
import bcrypt from 'bcryptjs';
import { WebSocketServer, WebSocket } from 'ws';
import { Modality, type LiveServerMessage } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { db, initializeDatabase } from './src/server/db.ts';
import {
  signToken,
  requireAuth,
  optionalAuth,
  requireRoles,
  rateLimit,
  type AuthedRequest,
} from './src/server/auth.ts';
import {
  createGeminiClient,
  extractGeminiErrorMessage,
  generateSmartItinerary,
  generateRecommendations,
  generateSearchGroundedInsights,
  generateMapsGroundedInsights,
} from './src/server/ai.ts';
import {
  searchIndiaPlaces,
  discoverRealWorldPlaces,
  discoverNearbyTourism,
  buildNearbyTripItinerary,
  registerSseClient,
  broadcastRealtimeEvent,
  type IndiaPlaceSuggestion,
  type PortalDestinationLite,
  type PortalListingLite,
} from './src/server/realtimePlaces.ts';
import { INDIA_STATES_AND_UTS, AUTHORITATIVE_SOURCES } from './src/data/indiaStatesAndUTs.ts';
import type { NearbyCategoryKey } from './src/types.ts';

initializeDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const RAZORPAY_TEST_SECRET = process.env.RAZORPAY_KEY_SECRET || 'razorpay_test_hmac_secret_smart_tourism';
const RAZORPAY_TEST_KEY_ID = process.env.RAZORPAY_KEY_ID || 'rzp_test_SmartTourismKA';

app.use(express.json({ limit: '5mb' }));

// Helper to parse JSON fields safely
function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

function enumerateDates(startStr: string, endStr: string): string[] {
  const dates: string[] = [];
  const start = new Date(`${startStr}T00:00:00Z`);
  const end = new Date(`${endStr}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return dates;
  const cursor = new Date(start);
  let safety = 0;
  while (cursor <= end && safety < 60) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safety++;
  }
  return dates;
}

function checkListingAvailability(listingId: number, checkIn: string, checkOut: string, guestsCount: number) {
  const listing = db.prepare('SELECT * FROM listings WHERE id = ? AND is_active = 1').get(listingId) as
    | {
        id: number;
        max_guests: number;
        price_per_unit: number;
        price_unit: string;
        owner_user_id: number;
        title: string;
      }
    | undefined;
  if (!listing) {
    return { available: false, reason: 'Listing not found or inactive.' };
  }
  if (guestsCount < 1 || guestsCount > listing.max_guests) {
    return { available: false, reason: `Guest count must be between 1 and ${listing.max_guests}.` };
  }

  const dates = enumerateDates(checkIn, checkOut);
  if (dates.length === 0) {
    return { available: false, reason: 'Invalid check-in or check-out date.' };
  }

  // Check manual owner blocks
  const blockedRows = db
    .prepare('SELECT blocked_date FROM availability_blocks WHERE listing_id = ? AND blocked_date >= ? AND blocked_date <= ?')
    .all(listingId, checkIn, checkOut) as Array<{ blocked_date: string }>;

  if (blockedRows.length > 0) {
    return {
      available: false,
      reason: `Unavailable on blocked date(s): ${blockedRows.map((b) => b.blocked_date).join(', ')}`,
    };
  }

  // Check overlapping active bookings (for homestays: check_out day allows same-day turnover; for single-day services: inclusive overlap)
  const conflict =
    listing.price_unit === 'night'
      ? (db
          .prepare(
            `SELECT booking_code, check_in, check_out FROM bookings
             WHERE listing_id = ?
               AND status IN ('pending_payment', 'pending_approval', 'confirmed')
               AND NOT (check_out <= ? OR check_in >= ?)`
          )
          .get(listingId, checkIn, checkOut) as { booking_code: string; check_in: string; check_out: string } | undefined)
      : (db
          .prepare(
            `SELECT booking_code, check_in, check_out FROM bookings
             WHERE listing_id = ?
               AND status IN ('pending_payment', 'pending_approval', 'confirmed')
               AND NOT (check_out < ? OR check_in > ?)`
          )
          .get(listingId, checkIn, checkOut) as { booking_code: string; check_in: string; check_out: string } | undefined);

  if (conflict) {
    return {
      available: false,
      reason: `Already booked between ${conflict.check_in} and ${conflict.check_out}. Please choose different dates.`,
    };
  }

  let unitsCount = 1;
  if (listing.price_unit === 'night') {
    const start = new Date(`${checkIn}T00:00:00Z`).getTime();
    const end = new Date(`${checkOut}T00:00:00Z`).getTime();
    unitsCount = Math.max(1, Math.round((end - start) / 86400000));
  } else if (listing.price_unit === 'person') {
    unitsCount = guestsCount;
  } else {
    unitsCount = Math.max(1, dates.length);
  }

  const subtotal = Number((listing.price_per_unit * unitsCount).toFixed(2));
  const taxAmount = Number((subtotal * 0.12).toFixed(2));
  const totalAmount = Number((subtotal + taxAmount).toFixed(2));

  return {
    available: true,
    listing,
    unitsCount,
    subtotal,
    taxAmount,
    totalAmount,
  };
}

function createNotification(userId: number, title: string, message: string, type: string, link = '/dashboard') {
  db.prepare('INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?)').run(
    userId,
    title,
    message,
    type,
    link
  );
}

// ---------- PUBLIC CONFIG ----------
app.get('/api/config/public', (_req, res) => {
  res.json({
    mapsApiKey: process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '',
    razorpayKeyId: RAZORPAY_TEST_KEY_ID,
    razorpayMode: 'test',
  });
});

// ---------- REAL-TIME SSE STREAM ----------
app.get('/api/events', (_req, res) => {
  registerSseClient(res);
});

// ---------- PAN-INDIA LIVE PLACE AUTOCOMPLETE & REAL-WORLD DISCOVERY ----------
function getPortalPlaceSuggestions(): IndiaPlaceSuggestion[] {
  const dests = db
    .prepare('SELECT name, district, region, lat, lng FROM destinations ORDER BY name ASC')
    .all() as Array<{ name: string; district: string; region: string; lat: number; lng: number }>;
  return dests.map((d) => ({
    name: d.name,
    displayName: `${d.name}, ${d.region}`,
    state: d.region,
    district: d.district,
    lat: d.lat,
    lng: d.lng,
    source: 'portal',
  }));
}

app.get('/api/places/autocomplete', async (req, res) => {
  const q = String(req.query.q || '');
  const portalPlaces = getPortalPlaceSuggestions();
  const items = await searchIndiaPlaces(q, portalPlaces);
  res.json({ items });
});

app.get('/api/places/discover', async (req, res) => {
  const q = req.query.q ? String(req.query.q) : undefined;
  const lat = req.query.lat !== undefined && req.query.lat !== '' ? Number(req.query.lat) : undefined;
  const lng = req.query.lng !== undefined && req.query.lng !== '' ? Number(req.query.lng) : undefined;
  const portalPlaces = getPortalPlaceSuggestions();

  const discovery = await discoverRealWorldPlaces({ q, lat, lng, portalPlaces });

  // Also return nearest verified bookable listings around the discovered center
  const rows = db
    .prepare(
      `SELECT l.*, d.name as destination_name, u.full_name as owner_name, u.avatar_url as owner_avatar
       FROM listings l
       JOIN destinations d ON l.destination_id = d.id
       JOIN users u ON l.owner_user_id = u.id
       WHERE l.is_active = 1 AND l.is_verified = 1`
    )
    .all() as Array<Record<string, unknown>>;

  const nearbyListings = rows
    .map((row) => ({
      ...formatListingRow(row),
      distance_km: haversineKm(discovery.center.lat, discovery.center.lng, Number(row.lat), Number(row.lng)),
    }))
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, 6);

  res.json({
    center: discovery.center,
    places: discovery.places,
    nearbyListings,
  });
});

// ---------- SMART NEARBY TOURISM DISCOVERY ENGINE & 28 STATES / 8 UTs ----------
app.get('/api/india/states', (_req, res) => {
  const destRows = db
    .prepare('SELECT id, name, slug, region, district, tagline, lat, lng, image_url, rating_avg, review_count FROM destinations')
    .all() as Array<Record<string, unknown>>;
  const listingRows = db
    .prepare('SELECT id, listing_type, location, destination_id FROM listings WHERE is_active = 1 AND is_verified = 1')
    .all() as Array<Record<string, unknown>>;

  const states = INDIA_STATES_AND_UTS.map((st) => {
    const nameLower = st.name.toLowerCase();
    const matchedDestinations = destRows.filter((d) => {
      const reg = String(d.region || '').toLowerCase();
      const dist = String(d.district || '').toLowerCase();
      return (
        reg.includes(nameLower) ||
        dist.includes(nameLower) ||
        (st.code === 'DL' && (reg.includes('delhi') || dist.includes('delhi'))) ||
        (st.code === 'JK' && (reg.includes('kashmir') || reg.includes('jammu'))) ||
        (st.code === 'KA' &&
          (reg.includes('western ghats') ||
            reg.includes('tungabhadra') ||
            reg.includes('malnad') ||
            reg.includes('mysore') ||
            reg.includes('karavali') ||
            reg.includes('tulu') ||
            reg.includes('chalukyan')))
      );
    });
    const matchedDestIds = new Set(matchedDestinations.map((d) => Number(d.id)));
    const matchedListingsCount = listingRows.filter(
      (l) => matchedDestIds.has(Number(l.destination_id)) || String(l.location || '').toLowerCase().includes(nameLower)
    ).length;

    return {
      ...st,
      portalDestinationsCount: matchedDestinations.length,
      portalListingsCount: matchedListingsCount,
      portalDestinations: matchedDestinations.map((d) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        district: d.district,
        tagline: d.tagline,
        lat: d.lat,
        lng: d.lng,
        image_url: d.image_url,
      })),
    };
  });

  res.json({
    totalStates: states.filter((s) => s.type === 'state').length,
    totalUnionTerritories: states.filter((s) => s.type === 'ut').length,
    authoritativeSources: AUTHORITATIVE_SOURCES,
    states,
  });
});

app.get('/api/nearby/discover', async (req, res) => {
  const q = req.query.q ? String(req.query.q) : undefined;
  const lat = req.query.lat !== undefined && req.query.lat !== '' ? Number(req.query.lat) : undefined;
  const lng = req.query.lng !== undefined && req.query.lng !== '' ? Number(req.query.lng) : undefined;
  const radiusKm = req.query.radius ? Number(req.query.radius) : 25;
  const category = (req.query.category ? String(req.query.category) : 'all') as NearbyCategoryKey;
  const sort = (req.query.sort ? String(req.query.sort) : 'recommended') as 'recommended' | 'distance' | 'rating';
  const interestsRaw = req.query.interests ? String(req.query.interests) : '';
  const interests = interestsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const portalPlaces = getPortalPlaceSuggestions();
  const portalDestinations = db
    .prepare('SELECT id, name, slug, region, district, tagline, description, lat, lng, image_url, rating_avg, review_count FROM destinations')
    .all() as PortalDestinationLite[];

  const rawListings = db
    .prepare(
      `SELECT l.id, l.title, l.subtitle, l.description, l.listing_type, l.category_label, l.location, l.lat, l.lng,
              l.price_per_unit, l.price_unit, l.rating_avg, l.review_count, l.images_json
       FROM listings l
       WHERE l.is_active = 1 AND l.is_verified = 1`
    )
    .all() as Array<Record<string, unknown>>;

  const portalListings: PortalListingLite[] = rawListings.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    subtitle: String(r.subtitle || ''),
    description: String(r.description || ''),
    listing_type: r.listing_type as PortalListingLite['listing_type'],
    category_label: String(r.category_label || ''),
    location: String(r.location || ''),
    lat: Number(r.lat),
    lng: Number(r.lng),
    price_per_unit: Number(r.price_per_unit),
    price_unit: String(r.price_unit || 'night'),
    rating_avg: Number(r.rating_avg || 0),
    review_count: Number(r.review_count || 0),
    images: safeJson<string[]>(r.images_json as string, []),
  }));

  const result = await discoverNearbyTourism({
    q,
    lat,
    lng,
    radiusKm,
    category,
    interests,
    sort,
    portalPlaces,
    portalDestinations,
    portalListings,
  });

  res.json(result);
});

app.post('/api/nearby/itinerary', optionalAuth, (req: AuthedRequest, res) => {
  const { destinationLabel = 'India', daysCount = 2, places = [] } = req.body || {};
  const generated = buildNearbyTripItinerary({
    destinationLabel: String(destinationLabel),
    daysCount: Number(daysCount) || 2,
    places: Array.isArray(places) ? places : [],
  });
  res.json(generated);
});

app.post('/api/nearby/itinerary/save', optionalAuth, (req: AuthedRequest, res) => {
  const { destinationName, startDate, endDate, travelers = 2, budgetInr = 12000, interests = ['Nearby Discovery'], itinerary } =
    req.body || {};
  if (!destinationName || !itinerary) {
    res.status(400).json({ error: 'Destination name and itinerary content are required.' });
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  const info = db
    .prepare(
      `INSERT INTO travel_itineraries (user_id, destination_name, start_date, end_date, budget_inr, travelers_count, interests_json, itinerary_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user?.userId || null,
      String(destinationName),
      String(startDate || today),
      String(endDate || today),
      Number(budgetInr) || 12000,
      Number(travelers) || 2,
      JSON.stringify(Array.isArray(interests) ? interests : ['Nearby Discovery']),
      JSON.stringify(itinerary)
    );

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    message: 'Nearby trip itinerary saved successfully.',
  });
});

// ---------- AUTH ROUTES ----------
app.post('/api/auth/register', rateLimit(20, 60000), (req, res) => {
  const {
    fullName,
    email,
    phone,
    password,
    role = 'tourist',
    avatarUrl = '',
    city,
    // Optional business fields
    businessName,
    businessCategory,
    businessAddress,
    location,
    description,
    licenseDocRef,
    // Optional guide fields
    languages,
    yearsExperience,
    expertise,
    tourPrice,
  } = req.body || {};

  if (!fullName || !email || !phone || !password) {
    res.status(400).json({ error: 'Full name, email, phone number, and password are required.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }
  if (!['tourist', 'business', 'guide'].includes(role)) {
    res.status(400).json({ error: 'Invalid account role selected.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);

  const tx = db.transaction(() => {
    const userRes = db
      .prepare(
        `INSERT INTO users (full_name, email, phone, password_hash, role, avatar_url, is_active, email_verified)
         VALUES (?, ?, ?, ?, ?, ?, 1, 1)`
      )
      .run(String(fullName).trim(), normalizedEmail, String(phone).trim(), passwordHash, role, avatarUrl);

    const userId = Number(userRes.lastInsertRowid);

    if (role === 'tourist') {
      db.prepare('INSERT INTO tourist_profiles (user_id, preferred_language, preferred_budget, city) VALUES (?, ?, ?, ?)').run(
        userId,
        'en',
        'midrange',
        String(city || location || 'Bengaluru').trim()
      );
    } else if (role === 'business') {
      db.prepare(
        `INSERT INTO business_profiles (user_id, owner_name, business_name, category, address, location, description, license_doc_ref, verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
      ).run(
        userId,
        String(fullName).trim(),
        businessName || `${fullName}'s Local Hospitality`,
        businessCategory || 'Homestay',
        businessAddress || 'Karnataka, India',
        location || 'Coorg',
        description || 'Authentic local tourism business offering community-rooted experiences.',
        licenseDocRef || `KAR-PENDING-${Date.now().toString().slice(-6)}`
      );
      createNotification(
        userId,
        'Business Application Submitted',
        'Your registration is under admin review. Verified listings become visible upon approval.',
        'verification',
        '/business'
      );
    } else if (role === 'guide') {
      db.prepare(
        `INSERT INTO guide_profiles (user_id, location, languages_json, years_experience, expertise, bio, tour_price, verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
      ).run(
        userId,
        location || 'Hampi',
        JSON.stringify(Array.isArray(languages) && languages.length ? languages : ['English', 'Kannada']),
        Number(yearsExperience) || 2,
        expertise || 'Local Heritage & Cultural Walks',
        description || 'Passionate local storyteller offering curated walking and heritage tours.',
        Number(tourPrice) || 1800
      );
      createNotification(
        userId,
        'Guide Profile Submitted',
        'Your tour guide profile has been submitted for admin verification.',
        'verification',
        '/business'
      );
    }

    return userId;
  });

  const userId = tx();
  const token = signToken({ userId, email: normalizedEmail, role, fullName: String(fullName).trim() });

  res.status(201).json({
    token,
    user: {
      id: userId,
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      role,
      avatarUrl,
    },
  });
});

app.post('/api/auth/login', rateLimit(30, 60000), (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = db
    .prepare('SELECT id, full_name, email, phone, password_hash, role, avatar_url, is_active FROM users WHERE email = ?')
    .get(String(email).trim().toLowerCase()) as
    | {
        id: number;
        full_name: string;
        email: string;
        phone: string;
        password_hash: string;
        role: 'tourist' | 'business' | 'guide' | 'admin';
        avatar_url: string;
        is_active: number;
      }
    | undefined;

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!user.is_active) {
    res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    return;
  }

  const token = signToken({ userId: user.id, email: user.email, role: user.role, fullName: user.full_name });

  res.json({
    token,
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatarUrl: user.avatar_url,
    },
  });
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ message: 'Logged out successfully.' });
});

app.post('/api/auth/forgot-password', rateLimit(10, 60000), (req, res) => {
  const { email } = req.body || {};
  if (!email) {
    res.status(400).json({ error: 'Please provide your registered email address.' });
    return;
  }
  const user = db.prepare('SELECT id, full_name FROM users WHERE email = ?').get(String(email).trim().toLowerCase()) as
    | { id: number; full_name: string }
    | undefined;
  // Always return consistent response to prevent email enumeration
  if (user) {
    createNotification(
      user.id,
      'Password Reset Requested',
      'A password reset verification link has been dispatched to your registered email.',
      'security',
      '/dashboard'
    );
  }
  res.json({
    message: 'If an account matches that email, password reset instructions have been sent.',
  });
});

// ---------- USER PROFILE ----------
app.get('/api/users/profile', requireAuth, (req: AuthedRequest, res) => {
  const user = db
    .prepare('SELECT id, full_name, email, phone, role, avatar_url, is_active, email_verified, created_at FROM users WHERE id = ?')
    .get(req.user!.userId) as Record<string, unknown>;

  let extraProfile: Record<string, unknown> | null = null;
  if (req.user!.role === 'tourist') {
    extraProfile = db.prepare('SELECT * FROM tourist_profiles WHERE user_id = ?').get(req.user!.userId) as Record<
      string,
      unknown
    > | null;
  } else if (req.user!.role === 'business') {
    extraProfile = db.prepare('SELECT * FROM business_profiles WHERE user_id = ?').get(req.user!.userId) as Record<
      string,
      unknown
    > | null;
  } else if (req.user!.role === 'guide') {
    extraProfile = db.prepare('SELECT * FROM guide_profiles WHERE user_id = ?').get(req.user!.userId) as Record<
      string,
      unknown
    > | null;
  }

  res.json({
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatarUrl: user.avatar_url,
      emailVerified: Boolean(user.email_verified),
      createdAt: user.created_at,
    },
    profile: extraProfile,
  });
});

app.put('/api/users/profile', requireAuth, (req: AuthedRequest, res) => {
  const { fullName, phone, avatarUrl, preferredLanguage, preferredBudget, interests, city } = req.body || {};
  db.prepare('UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone), avatar_url = COALESCE(?, avatar_url) WHERE id = ?').run(
    fullName || null,
    phone || null,
    avatarUrl !== undefined ? avatarUrl : null,
    req.user!.userId
  );

  if (req.user!.role === 'tourist') {
    db.prepare(
      `INSERT INTO tourist_profiles (user_id, preferred_language, preferred_budget, interests_json, city)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         preferred_language = COALESCE(excluded.preferred_language, tourist_profiles.preferred_language),
         preferred_budget = COALESCE(excluded.preferred_budget, tourist_profiles.preferred_budget),
         interests_json = COALESCE(excluded.interests_json, tourist_profiles.interests_json),
         city = COALESCE(excluded.city, tourist_profiles.city)`
    ).run(
      req.user!.userId,
      preferredLanguage || 'en',
      preferredBudget || 'midrange',
      interests ? JSON.stringify(interests) : JSON.stringify(['Heritage', 'Coffee Estates']),
      city || 'Bengaluru'
    );
  }

  res.json({ message: 'Profile updated successfully.' });
});

// ---------- LOCATIONS & DESTINATIONS ----------
app.get('/api/locations', (_req, res) => {
  const destRows = db
    .prepare('SELECT id, name, slug, district, region, lat, lng FROM destinations ORDER BY name ASC')
    .all() as Array<{ id: number; name: string; slug: string; district: string; region: string; lat: number; lng: number }>;
  const listingLocs = db
    .prepare('SELECT DISTINCT location FROM listings WHERE is_active = 1 AND is_verified = 1 ORDER BY location ASC')
    .all() as Array<{ location: string }>;

  const locationSet = new Set<string>();
  for (const d of destRows) {
    if (d.name) locationSet.add(d.name);
    if (d.district) locationSet.add(d.district);
  }
  for (const l of listingLocs) {
    if (l.location) locationSet.add(l.location);
  }

  res.json({
    locations: Array.from(locationSet).sort((a, b) => a.localeCompare(b)),
    destinations: destRows,
  });
});

app.get('/api/destinations', (_req, res) => {
  const rows = db.prepare('SELECT * FROM destinations ORDER BY rating_avg DESC, review_count DESC').all() as Array<
    Record<string, unknown>
  >;
  const listingsCountStmt = db.prepare('SELECT COUNT(*) as c FROM listings WHERE destination_id = ? AND is_active = 1');

  res.json(
    rows.map((d) => ({
      ...d,
      highlights: safeJson<string[]>(d.highlights_json as string, []),
      listingsCount: (listingsCountStmt.get(d.id) as { c: number }).c,
    }))
  );
});

app.get('/api/destinations/:id', (req, res) => {
  const param = req.params.id;
  const dest = (
    /^\d+$/.test(param)
      ? db.prepare('SELECT * FROM destinations WHERE id = ?').get(Number(param))
      : db.prepare('SELECT * FROM destinations WHERE slug = ?').get(param)
  ) as Record<string, unknown> | undefined;

  if (!dest) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const listings = db
    .prepare('SELECT * FROM listings WHERE destination_id = ? AND is_active = 1 AND is_verified = 1 ORDER BY rating_avg DESC')
    .all(dest.id) as Array<Record<string, unknown>>;

  res.json({
    ...dest,
    highlights: safeJson<string[]>(dest.highlights_json as string, []),
    listings: listings.map(formatListingRow),
  });
});

app.post('/api/destinations', requireAuth, requireRoles('admin'), (req, res) => {
  const { name, region, district, tagline, description, highlights, bestSeason, lat, lng, imageUrl } = req.body || {};
  if (!name || !region || !district || !description) {
    res.status(400).json({ error: 'Name, region, district, and description are required.' });
    return;
  }
  const slug = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const result = db
    .prepare(
      `INSERT INTO destinations (name, slug, region, district, tagline, description, highlights_json, best_season, lat, lng, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      name,
      `${slug}-${Date.now().toString().slice(-3)}`,
      region,
      district,
      tagline || `${region} cultural & nature retreat`,
      description,
      JSON.stringify(Array.isArray(highlights) ? highlights : []),
      bestSeason || 'October – March',
      Number(lat) || 12.9716,
      Number(lng) || 77.5946,
      imageUrl || '/src/assets/images/hero_coorg_hills_1794641349443.jpg'
    );
  const newDestId = Number(result.lastInsertRowid);
  broadcastRealtimeEvent('destination_changed', { id: newDestId, action: 'created' });
  res.status(201).json({ id: newDestId, message: 'Destination created.' });
});

app.put('/api/destinations/:id', requireAuth, requireRoles('admin'), (req, res) => {
  const { name, region, district, tagline, description, highlights, bestSeason, lat, lng, imageUrl } = req.body || {};
  db.prepare(
    `UPDATE destinations SET
       name = COALESCE(?, name),
       region = COALESCE(?, region),
       district = COALESCE(?, district),
       tagline = COALESCE(?, tagline),
       description = COALESCE(?, description),
       highlights_json = COALESCE(?, highlights_json),
       best_season = COALESCE(?, best_season),
       lat = COALESCE(?, lat),
       lng = COALESCE(?, lng),
       image_url = COALESCE(?, image_url)
     WHERE id = ?`
  ).run(
    name || null,
    region || null,
    district || null,
    tagline || null,
    description || null,
    highlights ? JSON.stringify(highlights) : null,
    bestSeason || null,
    lat !== undefined ? Number(lat) : null,
    lng !== undefined ? Number(lng) : null,
    imageUrl || null,
    Number(req.params.id)
  );
  broadcastRealtimeEvent('destination_changed', { id: Number(req.params.id), action: 'updated' });
  res.json({ message: 'Destination updated.' });
});

app.delete('/api/destinations/:id', requireAuth, requireRoles('admin'), (req, res) => {
  db.prepare('DELETE FROM destinations WHERE id = ?').run(Number(req.params.id));
  broadcastRealtimeEvent('destination_changed', { id: Number(req.params.id), action: 'deleted' });
  res.json({ message: 'Destination deleted.' });
});

// ---------- LISTINGS ----------
function formatListingRow(l: Record<string, unknown>) {
  return {
    ...l,
    amenities: safeJson<string[]>(l.amenities_json as string, []),
    languages: safeJson<string[]>(l.languages_json as string, []),
    images: safeJson<string[]>(l.images_json as string, []),
  };
}

app.get('/api/listings', (req, res) => {
  const {
    type,
    destinationId,
    destination,
    location,
    q,
    minPrice,
    maxPrice,
    minRating,
    amenity,
    language,
    guests,
    checkIn,
    checkOut,
    lat,
    lng,
    sort = 'rating',
    page = '1',
    limit = '24',
  } = req.query as Record<string, string>;

  const where: string[] = ['l.is_active = 1', 'l.is_verified = 1'];
  const params: unknown[] = [];

  if (type && type !== 'all') {
    where.push('l.listing_type = ?');
    params.push(type);
  }
  if (destinationId && /^\d+$/.test(destinationId)) {
    where.push('l.destination_id = ?');
    params.push(Number(destinationId));
  }
  if (destination && destination.trim() && destination !== 'all') {
    where.push('(LOWER(d.name) LIKE LOWER(?) OR LOWER(d.slug) LIKE LOWER(?) OR LOWER(d.district) LIKE LOWER(?) OR LOWER(l.location) LIKE LOWER(?))');
    const destPat = `%${destination.trim()}%`;
    params.push(destPat, destPat, destPat, destPat);
  }
  if (location && location.trim() && location !== 'all') {
    where.push('(LOWER(l.location) LIKE LOWER(?) OR LOWER(l.address) LIKE LOWER(?) OR LOWER(d.name) LIKE LOWER(?) OR LOWER(d.district) LIKE LOWER(?))');
    const locPat = `%${location.trim()}%`;
    params.push(locPat, locPat, locPat, locPat);
  }
  if (q && q.trim()) {
    where.push('(LOWER(l.title) LIKE LOWER(?) OR LOWER(l.subtitle) LIKE LOWER(?) OR LOWER(l.location) LIKE LOWER(?) OR LOWER(l.category_label) LIKE LOWER(?) OR LOWER(d.name) LIKE LOWER(?))');
    const qPat = `%${q.trim()}%`;
    params.push(qPat, qPat, qPat, qPat, qPat);
  }
  if (minPrice) {
    where.push('l.price_per_unit >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice) {
    where.push('l.price_per_unit <= ?');
    params.push(Number(maxPrice));
  }
  if (minRating) {
    where.push('l.rating_avg >= ?');
    params.push(Number(minRating));
  }
  if (guests) {
    where.push('l.max_guests >= ?');
    params.push(Number(guests));
  }
  if (amenity) {
    where.push('LOWER(l.amenities_json) LIKE LOWER(?)');
    params.push(`%${amenity}%`);
  }
  if (language) {
    where.push('LOWER(l.languages_json) LIKE LOWER(?)');
    params.push(`%${language}%`);
  }

  let orderBy = 'l.rating_avg DESC, l.review_count DESC';
  if (sort === 'price_asc') orderBy = 'l.price_per_unit ASC';
  if (sort === 'price_desc') orderBy = 'l.price_per_unit DESC';
  if (sort === 'newest') orderBy = 'l.created_at DESC';

  const sql = `
    SELECT l.*, d.name as destination_name, u.full_name as owner_name, u.avatar_url as owner_avatar
    FROM listings l
    JOIN destinations d ON l.destination_id = d.id
    JOIN users u ON l.owner_user_id = u.id
    WHERE ${where.join(' AND ')}
    ORDER BY ${orderBy}
  `;

  let rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;

  // Optional date availability filter
  if (checkIn && checkOut) {
    rows = rows.filter((row) => checkListingAvailability(Number(row.id), checkIn, checkOut, Number(guests) || 1).available);
  }

  // Compute distance_km if user coordinates provided
  const userLat = lat ? Number(lat) : NaN;
  const userLng = lng ? Number(lng) : NaN;
  if (!Number.isNaN(userLat) && !Number.isNaN(userLng)) {
    rows = rows.map((row) => ({
      ...row,
      distance_km: haversineKm(userLat, userLng, Number(row.lat), Number(row.lng)),
    }));
    if (sort === 'nearest') {
      rows.sort((a, b) => Number(a.distance_km ?? 99999) - Number(b.distance_km ?? 99999));
    }
  }

  const total = rows.length;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 24));
  const paginated = rows.slice((pageNum - 1) * limitNum, pageNum * limitNum).map(formatListingRow);

  res.json({
    items: paginated,
    total,
    page: pageNum,
    totalPages: Math.max(1, Math.ceil(total / limitNum)),
  });
});

app.get('/api/listings/:id', optionalAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const listing = db
    .prepare(
      `SELECT l.*, d.name as destination_name, d.slug as destination_slug, u.full_name as owner_name, u.avatar_url as owner_avatar
       FROM listings l
       JOIN destinations d ON l.destination_id = d.id
       JOIN users u ON l.owner_user_id = u.id
       WHERE l.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!listing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }

  const blocked = db
    .prepare('SELECT blocked_date, reason FROM availability_blocks WHERE listing_id = ? ORDER BY blocked_date ASC')
    .all(id) as Array<{ blocked_date: string; reason: string }>;

  const bookedRanges = db
    .prepare(
      `SELECT check_in, check_out FROM bookings
       WHERE listing_id = ? AND status IN ('pending_payment', 'pending_approval', 'confirmed')`
    )
    .all(id) as Array<{ check_in: string; check_out: string }>;

  const reviews = db
    .prepare(
      `SELECT r.*, u.full_name as reviewer_name, u.avatar_url as reviewer_avatar
       FROM reviews r
       JOIN users u ON r.tourist_id = u.id
       WHERE r.listing_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(id);

  // Check if current logged-in tourist has an unreviewed completed booking for this listing
  let eligibleBookingId: number | null = null;
  let isFavorite = false;
  if (req.user) {
    const eligible = db
      .prepare(
        `SELECT b.id FROM bookings b
         LEFT JOIN reviews r ON r.booking_id = b.id
         WHERE b.tourist_id = ? AND b.listing_id = ? AND b.status = 'completed' AND r.id IS NULL
         LIMIT 1`
      )
      .get(req.user.userId, id) as { id: number } | undefined;
    eligibleBookingId = eligible ? eligible.id : null;

    const fav = db
      .prepare('SELECT id FROM favorites WHERE user_id = ? AND listing_id = ?')
      .get(req.user.userId, id);
    isFavorite = Boolean(fav);
  }

  res.json({
    ...formatListingRow(listing),
    blockedDates: blocked,
    bookedRanges,
    reviews,
    eligibleBookingId,
    isFavorite,
  });
});

app.post('/api/listings', requireAuth, requireRoles('business', 'guide', 'admin'), async (req: AuthedRequest, res) => {
  const {
    destinationId,
    customDestination,
    customRegion,
    listingType,
    categoryLabel,
    title,
    subtitle,
    description,
    location,
    address,
    lat,
    lng,
    pricePerUnit,
    priceUnit,
    maxGuests,
    amenities,
    languages,
    images,
    contactPhone,
    contactEmail,
    experienceYears,
  } = req.body || {};

  const customDestName = typeof customDestination === 'string' ? customDestination.trim() : '';
  const hasValidDestId = destinationId && destinationId !== 'custom' && /^\d+$/.test(String(destinationId));

  if ((!hasValidDestId && !customDestName) || !listingType || !title || !description || !pricePerUnit) {
    res.status(400).json({ error: 'Destination (existing or custom), listing type, title, description, and price are required.' });
    return;
  }

  // Check if business/guide is verified (admin-created listings are auto-verified)
  let isVerified = req.user!.role === 'admin' ? 1 : 0;
  if (req.user!.role === 'business') {
    const bp = db.prepare('SELECT verification_status FROM business_profiles WHERE user_id = ?').get(req.user!.userId) as
      | { verification_status: string }
      | undefined;
    if (bp?.verification_status === 'approved') isVerified = 1;
  } else if (req.user!.role === 'guide') {
    const gp = db.prepare('SELECT verification_status FROM guide_profiles WHERE user_id = ?').get(req.user!.userId) as
      | { verification_status: string }
      | undefined;
    if (gp?.verification_status === 'approved') isVerified = 1;
  }

  let resolvedDestId = hasValidDestId ? Number(destinationId) : 0;
  let dest = hasValidDestId
    ? (db.prepare('SELECT id, name, lat, lng FROM destinations WHERE id = ?').get(resolvedDestId) as
        | { id: number; name: string; lat: number; lng: number }
        | undefined)
    : undefined;

  if (!dest && customDestName) {
    const existingDest = db
      .prepare('SELECT id, name, lat, lng FROM destinations WHERE LOWER(name) = LOWER(?)')
      .get(customDestName) as { id: number; name: string; lat: number; lng: number } | undefined;

    if (existingDest) {
      dest = existingDest;
      resolvedDestId = existingDest.id;
    } else {
      let geoLat = lat !== undefined && lat !== '' && !Number.isNaN(Number(lat)) ? Number(lat) : NaN;
      let geoLng = lng !== undefined && lng !== '' && !Number.isNaN(Number(lng)) ? Number(lng) : NaN;
      let geoRegion = typeof customRegion === 'string' && customRegion.trim() ? customRegion.trim() : '';

      if (Number.isNaN(geoLat) || Number.isNaN(geoLng)) {
        const geoMatches = await searchIndiaPlaces(customDestName || String(location || ''), []);
        if (geoMatches.length > 0) {
          geoLat = geoMatches[0].lat;
          geoLng = geoMatches[0].lng;
          if (!geoRegion) geoRegion = geoMatches[0].state || 'India';
        }
      }

      const slug = customDestName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const destLat = !Number.isNaN(geoLat) ? geoLat : 20.5937;
      const destLng = !Number.isNaN(geoLng) ? geoLng : 78.9629;
      const destRegion = geoRegion || 'India';
      const destDistrict = (typeof location === 'string' && location.trim()) || customDestName;
      const destInfo = db
        .prepare(
          `INSERT INTO destinations (name, slug, region, district, tagline, description, highlights_json, best_season, lat, lng, image_url)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          customDestName,
          `${slug || 'dest'}-${Date.now().toString().slice(-4)}`,
          destRegion,
          destDistrict,
          `Community-hosted stays & experiences in ${customDestName}`,
          `Explore authentic local hospitality, guided walks, and regional cuisine in ${customDestName}.`,
          JSON.stringify([customDestName, destDistrict]),
          'October – March',
          destLat,
          destLng,
          '/src/assets/images/hero_coorg_hills_1794641349443.jpg'
        );
      resolvedDestId = Number(destInfo.lastInsertRowid);
      dest = { id: resolvedDestId, name: customDestName, lat: destLat, lng: destLng };
    }
  }

  if (!dest) {
    res.status(404).json({ error: 'Selected destination was not found.' });
    return;
  }

  const resolvedLocation = (typeof location === 'string' && location.trim()) || dest.name;
  const resolvedAddress = (typeof address === 'string' && address.trim()) || `${resolvedLocation}, India`;
  const resolvedLat = lat !== undefined && lat !== '' && !Number.isNaN(Number(lat)) ? Number(lat) : dest.lat;
  const resolvedLng = lng !== undefined && lng !== '' && !Number.isNaN(Number(lng)) ? Number(lng) : dest.lng;

  const result = db
    .prepare(
      `INSERT INTO listings (
        owner_user_id, destination_id, listing_type, category_label, title, subtitle, description,
        location, address, lat, lng, price_per_unit, price_unit, max_guests, amenities_json,
        languages_json, images_json, contact_phone, contact_email, experience_years, is_active, is_verified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    )
    .run(
      req.user!.userId,
      resolvedDestId,
      listingType,
      categoryLabel || (listingType === 'guide' ? 'Certified Guide' : listingType === 'cultural' ? 'Cultural Experience' : listingType === 'restaurant' ? 'Local Heritage Dining' : 'Homestay'),
      title,
      subtitle || `Authentic local ${listingType} experience`,
      description,
      resolvedLocation,
      resolvedAddress,
      resolvedLat,
      resolvedLng,
      Number(pricePerUnit),
      priceUnit || (listingType === 'homestay' ? 'night' : listingType === 'guide' ? 'day' : 'person'),
      Number(maxGuests) || 4,
      JSON.stringify(Array.isArray(amenities) ? amenities : []),
      JSON.stringify(Array.isArray(languages) ? languages : ['English', 'Kannada']),
      JSON.stringify(
        Array.isArray(images) && images.length > 0
          ? images
          : ['/src/assets/images/homestay_malnad_estate_1794641350783.jpg']
      ),
      contactPhone || '+91 98450 00000',
      contactEmail || req.user!.email,
      Number(experienceYears) || 0,
      isVerified
    );

  const newListingId = Number(result.lastInsertRowid);
  broadcastRealtimeEvent('listing_changed', { id: newListingId, location: resolvedLocation, action: 'created' });
  res.status(201).json({
    id: newListingId,
    destinationId: resolvedDestId,
    isVerified: Boolean(isVerified),
    message: isVerified ? 'Listing published live.' : 'Listing saved. It will appear publicly once your business verification is approved.',
  });
});

app.put('/api/listings/:id', requireAuth, requireRoles('business', 'guide', 'admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT owner_user_id FROM listings WHERE id = ?').get(id) as
    | { owner_user_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.owner_user_id !== req.user!.userId) {
    res.status(403).json({ error: 'You can only edit your own listings.' });
    return;
  }

  const {
    title,
    subtitle,
    description,
    location,
    address,
    pricePerUnit,
    maxGuests,
    amenities,
    languages,
    images,
    contactPhone,
    contactEmail,
    isActive,
  } = req.body || {};

  db.prepare(
    `UPDATE listings SET
       title = COALESCE(?, title),
       subtitle = COALESCE(?, subtitle),
       description = COALESCE(?, description),
       location = COALESCE(?, location),
       address = COALESCE(?, address),
       price_per_unit = COALESCE(?, price_per_unit),
       max_guests = COALESCE(?, max_guests),
       amenities_json = COALESCE(?, amenities_json),
       languages_json = COALESCE(?, languages_json),
       images_json = COALESCE(?, images_json),
       contact_phone = COALESCE(?, contact_phone),
       contact_email = COALESCE(?, contact_email),
       is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    title || null,
    subtitle || null,
    description || null,
    location || null,
    address || null,
    pricePerUnit !== undefined ? Number(pricePerUnit) : null,
    maxGuests !== undefined ? Number(maxGuests) : null,
    amenities ? JSON.stringify(amenities) : null,
    languages ? JSON.stringify(languages) : null,
    images ? JSON.stringify(images) : null,
    contactPhone || null,
    contactEmail || null,
    isActive !== undefined ? (isActive ? 1 : 0) : null,
    id
  );

  broadcastRealtimeEvent('listing_changed', { id, action: 'updated' });
  res.json({ message: 'Listing updated successfully.' });
});

app.delete('/api/listings/:id', requireAuth, requireRoles('business', 'guide', 'admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT owner_user_id FROM listings WHERE id = ?').get(id) as
    | { owner_user_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.owner_user_id !== req.user!.userId) {
    res.status(403).json({ error: 'You can only delete your own listings.' });
    return;
  }
  db.prepare('DELETE FROM listings WHERE id = ?').run(id);
  broadcastRealtimeEvent('listing_changed', { id, action: 'deleted' });
  res.json({ message: 'Listing deleted.' });
});

app.post('/api/listings/:id/availability', requireAuth, requireRoles('business', 'guide', 'admin'), (req: AuthedRequest, res) => {
  const listingId = Number(req.params.id);
  const { blockedDate, reason } = req.body || {};
  const existing = db.prepare('SELECT owner_user_id FROM listings WHERE id = ?').get(listingId) as
    | { owner_user_id: number }
    | undefined;
  if (!existing || (req.user!.role !== 'admin' && existing.owner_user_id !== req.user!.userId)) {
    res.status(403).json({ error: 'Not authorized to manage availability for this listing.' });
    return;
  }
  if (!blockedDate) {
    res.status(400).json({ error: 'Blocked date is required.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO availability_blocks (listing_id, blocked_date, reason) VALUES (?, ?, ?)').run(
    listingId,
    blockedDate,
    reason || 'Host blocked'
  );
  broadcastRealtimeEvent('availability_changed', { listingId, blockedDate, action: 'blocked' });
  res.json({ message: `Date ${blockedDate} blocked.` });
});

app.delete('/api/listings/:id/availability/:date', requireAuth, requireRoles('business', 'guide', 'admin'), (req: AuthedRequest, res) => {
  const listingId = Number(req.params.id);
  const existing = db.prepare('SELECT owner_user_id FROM listings WHERE id = ?').get(listingId) as
    | { owner_user_id: number }
    | undefined;
  if (!existing || (req.user!.role !== 'admin' && existing.owner_user_id !== req.user!.userId)) {
    res.status(403).json({ error: 'Not authorized.' });
    return;
  }
  db.prepare('DELETE FROM availability_blocks WHERE listing_id = ? AND blocked_date = ?').run(listingId, req.params.date);
  broadcastRealtimeEvent('availability_changed', { listingId, blockedDate: req.params.date, action: 'unblocked' });
  res.json({ message: `Date ${req.params.date} unblocked.` });
});

// ---------- BOOKINGS & SERVER-SIDE VALIDATION ----------
app.post('/api/bookings/check-availability', (req, res) => {
  const { listingId, checkIn, checkOut, guestsCount = 2 } = req.body || {};
  if (!listingId || !checkIn || !checkOut) {
    res.status(400).json({ error: 'Listing, check-in date, and check-out date are required.' });
    return;
  }
  const result = checkListingAvailability(Number(listingId), String(checkIn), String(checkOut), Number(guestsCount));
  res.json(result);
});

app.post('/api/bookings', requireAuth, (req: AuthedRequest, res) => {
  const { listingId, checkIn, checkOut, guestsCount = 2, guestName, guestEmail, guestPhone, specialRequests = '' } =
    req.body || {};

  if (!listingId || !checkIn || !checkOut || !guestName || !guestEmail || !guestPhone) {
    res.status(400).json({ error: 'All booking and guest details are required.' });
    return;
  }

  try {
    const booking = db.transaction(() => {
      const avail = checkListingAvailability(Number(listingId), String(checkIn), String(checkOut), Number(guestsCount));
      if (!avail.available || !avail.listing) {
        throw new Error(avail.reason || 'Selected dates are unavailable.');
      }

      const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const rand = Math.floor(1000 + Math.random() * 9000);
      const bookingCode = `SLT-${dateTag}-${rand}`;

      const info = db
        .prepare(
          `INSERT INTO bookings (
            booking_code, tourist_id, listing_id, check_in, check_out, guests_count,
            guest_name, guest_email, guest_phone, special_requests,
            unit_price, units_count, tax_amount, total_amount, status, payment_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment', 'unpaid')`
        )
        .run(
          bookingCode,
          req.user!.userId,
          avail.listing.id,
          checkIn,
          checkOut,
          Number(guestsCount),
          guestName,
          guestEmail,
          guestPhone,
          specialRequests,
          avail.listing.price_per_unit,
          avail.unitsCount,
          avail.taxAmount,
          avail.totalAmount
        );

      return {
        id: Number(info.lastInsertRowid),
        bookingCode,
        totalAmount: avail.totalAmount,
        taxAmount: avail.taxAmount,
        unitsCount: avail.unitsCount,
        listingTitle: avail.listing.title,
      };
    })();

    broadcastRealtimeEvent('booking_changed', { bookingId: booking.id, listingId: Number(listingId), action: 'created' });
    res.status(201).json(booking);
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Unable to create booking.' });
  }
});

app.get('/api/bookings', requireAuth, (req: AuthedRequest, res) => {
  let sql = `
    SELECT b.*, l.title as listing_title, l.listing_type, l.location, l.images_json, l.price_unit,
           p.razorpay_order_id, p.razorpay_payment_id, p.receipt_number, p.refund_status, p.method as payment_method,
           (SELECT id FROM reviews r WHERE r.booking_id = b.id LIMIT 1) as review_id
    FROM bookings b
    JOIN listings l ON b.listing_id = l.id
    LEFT JOIN payments p ON p.booking_id = b.id AND p.id = (SELECT MAX(id) FROM payments WHERE booking_id = b.id)
  `;
  const params: unknown[] = [];

  if (req.user!.role === 'tourist') {
    sql += ' WHERE b.tourist_id = ?';
    params.push(req.user!.userId);
  } else if (req.user!.role === 'business' || req.user!.role === 'guide') {
    sql += ' WHERE l.owner_user_id = ?';
    params.push(req.user!.userId);
  }

  sql += ' ORDER BY b.created_at DESC';
  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;

  res.json(
    rows.map((r) => ({
      ...r,
      images: safeJson<string[]>(r.images_json as string, []),
      hasReviewed: Boolean(r.review_id),
    }))
  );
});

app.get('/api/bookings/:id', requireAuth, (req: AuthedRequest, res) => {
  const row = db
    .prepare(
      `SELECT b.*, l.title as listing_title, l.owner_user_id, l.location, l.address, l.contact_phone, l.contact_email, l.images_json,
              p.razorpay_order_id, p.razorpay_payment_id, p.receipt_number, p.refund_status, p.status as gateway_status
       FROM bookings b
       JOIN listings l ON b.listing_id = l.id
       LEFT JOIN payments p ON p.booking_id = b.id AND p.id = (SELECT MAX(id) FROM payments WHERE booking_id = b.id)
       WHERE b.id = ?`
    )
    .get(Number(req.params.id)) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }
  if (
    req.user!.role !== 'admin' &&
    row.tourist_id !== req.user!.userId &&
    row.owner_user_id !== req.user!.userId
  ) {
    res.status(403).json({ error: 'Not authorized to view this booking.' });
    return;
  }
  res.json({ ...row, images: safeJson<string[]>(row.images_json as string, []) });
});

app.patch('/api/bookings/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!['confirmed', 'completed', 'cancelled', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Invalid booking status.' });
    return;
  }

  const booking = db
    .prepare(
      `SELECT b.*, l.owner_user_id, l.title as listing_title
       FROM bookings b JOIN listings l ON b.listing_id = l.id
       WHERE b.id = ?`
    )
    .get(id) as
    | {
        id: number;
        booking_code: string;
        tourist_id: number;
        owner_user_id: number;
        listing_title: string;
        status: string;
        payment_status: string;
      }
    | undefined;

  if (!booking) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }

  const isOwner = booking.owner_user_id === req.user!.userId;
  const isTourist = booking.tourist_id === req.user!.userId;
  const isAdmin = req.user!.role === 'admin';

  if (status === 'cancelled' && !isTourist && !isAdmin) {
    res.status(403).json({ error: 'Only the booking guest or admin can cancel this booking.' });
    return;
  }
  if (['confirmed', 'completed', 'rejected'].includes(status) && !isOwner && !isAdmin) {
    res.status(403).json({ error: 'Only the host, guide, or admin can update this status.' });
    return;
  }

  let newPaymentStatus = booking.payment_status;
  if ((status === 'cancelled' || status === 'rejected') && booking.payment_status === 'paid') {
    newPaymentStatus = 'refunded';
    db.prepare(`UPDATE payments SET status = 'refunded', refund_status = 'processed' WHERE booking_id = ? AND status = 'captured'`).run(id);
  }

  db.prepare(`UPDATE bookings SET status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?`).run(
    status,
    newPaymentStatus,
    id
  );

  createNotification(
    booking.tourist_id,
    `Booking ${status.toUpperCase()} · ${booking.booking_code}`,
    `Your booking for ${booking.listing_title} is now marked as ${status}.${newPaymentStatus === 'refunded' ? ' Full refund has been initiated to your original payment method.' : ''}`,
    'booking',
    '/dashboard'
  );

  broadcastRealtimeEvent('booking_changed', { bookingId: id, status, action: 'status_updated' });
  res.json({ message: `Booking status updated to ${status}.`, paymentStatus: newPaymentStatus });
});

// ---------- RAZORPAY TEST MODE PAYMENTS ----------
app.post('/api/payments/create-order', requireAuth, rateLimit(30, 60000), (req: AuthedRequest, res) => {
  const { bookingId } = req.body || {};
  const booking = db
    .prepare('SELECT id, booking_code, tourist_id, total_amount, payment_status FROM bookings WHERE id = ?')
    .get(Number(bookingId)) as
    | { id: number; booking_code: string; tourist_id: number; total_amount: number; payment_status: string }
    | undefined;

  if (!booking) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }
  if (booking.tourist_id !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Not authorized.' });
    return;
  }
  if (booking.payment_status === 'paid') {
    res.status(400).json({ error: 'Booking is already paid.' });
    return;
  }

  const orderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(
    `INSERT INTO payments (booking_id, gateway, razorpay_order_id, amount, currency, status)
     VALUES (?, 'razorpay_test', ?, ?, 'INR', 'created')`
  ).run(booking.id, orderId, booking.total_amount);

  res.json({
    orderId,
    amountPaise: Math.round(booking.total_amount * 100),
    amountInr: booking.total_amount,
    currency: 'INR',
    keyId: RAZORPAY_TEST_KEY_ID,
    bookingCode: booking.booking_code,
    mode: 'test',
  });
});

app.post('/api/payments/verify', requireAuth, (req: AuthedRequest, res) => {
  const { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature, method = 'upi', simulateClientTest = true } =
    req.body || {};

  const booking = db
    .prepare(
      `SELECT b.*, l.owner_user_id, l.title as listing_title
       FROM bookings b JOIN listings l ON b.listing_id = l.id WHERE b.id = ?`
    )
    .get(Number(bookingId)) as
    | {
        id: number;
        booking_code: string;
        tourist_id: number;
        owner_user_id: number;
        listing_title: string;
        total_amount: number;
      }
    | undefined;

  if (!booking) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }

  const paymentRow = db
    .prepare('SELECT id, razorpay_order_id FROM payments WHERE booking_id = ? AND razorpay_order_id = ?')
    .get(booking.id, razorpayOrderId) as { id: number; razorpay_order_id: string } | undefined;

  if (!paymentRow) {
    res.status(400).json({ error: 'Order ID mismatch for this booking.' });
    return;
  }

  const paymentId = razorpayPaymentId || `pay_test_${crypto.randomBytes(6).toString('hex')}`;
  const expectedSig = crypto
    .createHmac('sha256', RAZORPAY_TEST_SECRET)
    .update(`${razorpayOrderId}|${paymentId}`)
    .digest('hex');

  const finalSignature = simulateClientTest && !razorpaySignature ? expectedSig : razorpaySignature;
  if (finalSignature !== expectedSig) {
    db.prepare(`UPDATE payments SET status = 'failed' WHERE id = ?`).run(paymentRow.id);
    db.prepare(`UPDATE bookings SET payment_status = 'failed' WHERE id = ?`).run(booking.id);
    res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
    return;
  }

  const receiptNumber = `RCPT-${booking.booking_code}`;
  db.transaction(() => {
    db.prepare(
      `UPDATE payments SET razorpay_payment_id = ?, razorpay_signature = ?, method = ?, status = 'captured', receipt_number = ?
       WHERE id = ?`
    ).run(paymentId, finalSignature, method, receiptNumber, paymentRow.id);

    db.prepare(`UPDATE bookings SET status = 'confirmed', payment_status = 'paid', updated_at = datetime('now') WHERE id = ?`).run(
      booking.id
    );

    createNotification(
      booking.tourist_id,
      `Payment Confirmed · ${booking.booking_code}`,
      `₹${booking.total_amount.toLocaleString('en-IN')} received via Razorpay Test Mode (${method.toUpperCase()}). Receipt ${receiptNumber} is ready.`,
      'payment',
      '/dashboard'
    );
    createNotification(
      booking.owner_user_id,
      `New Confirmed Booking · ${booking.booking_code}`,
      `${booking.listing_title} booked and paid (₹${booking.total_amount.toLocaleString('en-IN')}).`,
      'booking',
      '/business'
    );
  })();

  broadcastRealtimeEvent('payment_verified', { bookingId: booking.id, paymentId, receiptNumber });
  res.json({
    verified: true,
    paymentId,
    receiptNumber,
    bookingCode: booking.booking_code,
    status: 'confirmed',
  });
});

app.post('/api/payments/simulate-failure', requireAuth, (req: AuthedRequest, res) => {
  const { bookingId, razorpayOrderId, reason = 'Bank declined test authorization' } = req.body || {};
  db.prepare(`UPDATE payments SET status = 'failed' WHERE booking_id = ? AND razorpay_order_id = ?`).run(
    Number(bookingId),
    razorpayOrderId
  );
  db.prepare(`UPDATE bookings SET payment_status = 'failed' WHERE id = ?`).run(Number(bookingId));
  res.json({ verified: false, error: reason });
});

app.get('/api/payments/history', requireAuth, (req: AuthedRequest, res) => {
  let sql = `
    SELECT p.*, b.booking_code, b.check_in, b.check_out, b.guest_name, l.title as listing_title, l.owner_user_id
    FROM payments p
    JOIN bookings b ON p.booking_id = b.id
    JOIN listings l ON b.listing_id = l.id
  `;
  const params: unknown[] = [];
  if (req.user!.role === 'tourist') {
    sql += ' WHERE b.tourist_id = ?';
    params.push(req.user!.userId);
  } else if (req.user!.role === 'business' || req.user!.role === 'guide') {
    sql += ' WHERE l.owner_user_id = ?';
    params.push(req.user!.userId);
  }
  sql += ' ORDER BY p.created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/payments/:bookingId/receipt', requireAuth, (req: AuthedRequest, res) => {
  const row = db
    .prepare(
      `SELECT b.*, l.title as listing_title, l.location, l.address, l.category_label, l.owner_user_id,
              p.razorpay_order_id, p.razorpay_payment_id, p.receipt_number, p.method, p.status as payment_gateway_status, p.refund_status, p.created_at as paid_at
       FROM bookings b
       JOIN listings l ON b.listing_id = l.id
       LEFT JOIN payments p ON p.booking_id = b.id AND p.status IN ('captured', 'refunded')
       WHERE b.id = ?`
    )
    .get(Number(req.params.bookingId)) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Receipt not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && row.tourist_id !== req.user!.userId && row.owner_user_id !== req.user!.userId) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  res.json(row);
});

// ---------- REVIEWS ----------
app.get('/api/reviews/:listingId', (req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, u.full_name as reviewer_name, u.avatar_url as reviewer_avatar
       FROM reviews r JOIN users u ON r.tourist_id = u.id
       WHERE r.listing_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(Number(req.params.listingId));
  res.json(rows);
});

app.post('/api/reviews', requireAuth, (req: AuthedRequest, res) => {
  const { listingId, bookingId, rating, title, comment, photoUrl = '' } = req.body || {};
  if (!listingId || !bookingId || !rating || !title || !comment) {
    res.status(400).json({ error: 'Listing, completed booking, rating, title, and review comment are required.' });
    return;
  }

  const booking = db
    .prepare('SELECT id, tourist_id, listing_id, status FROM bookings WHERE id = ? AND listing_id = ?')
    .get(Number(bookingId), Number(listingId)) as
    | { id: number; tourist_id: number; listing_id: number; status: string }
    | undefined;

  if (!booking || booking.tourist_id !== req.user!.userId) {
    res.status(403).json({ error: 'No matching booking found for your account.' });
    return;
  }
  if (booking.status !== 'completed') {
    res.status(403).json({ error: 'Only customers with completed bookings can submit a review.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM reviews WHERE booking_id = ?').get(booking.id);
  if (existing) {
    res.status(409).json({ error: 'You have already reviewed this booking.' });
    return;
  }

  db.transaction(() => {
    db.prepare(
      'INSERT INTO reviews (listing_id, booking_id, tourist_id, rating, title, comment, photo_url) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(Number(listingId), booking.id, req.user!.userId, Math.min(5, Math.max(1, Number(rating))), title, comment, photoUrl);

    const agg = db
      .prepare('SELECT AVG(rating) as avg_rating, COUNT(*) as cnt FROM reviews WHERE listing_id = ?')
      .get(Number(listingId)) as { avg_rating: number; cnt: number };

    db.prepare('UPDATE listings SET rating_avg = ?, review_count = ? WHERE id = ?').run(
      Number((agg.avg_rating || 4.8).toFixed(1)),
      agg.cnt,
      Number(listingId)
    );
  })();

  broadcastRealtimeEvent('review_changed', { listingId: Number(listingId), action: 'created' });
  res.status(201).json({ message: 'Thank you! Your verified review has been published.' });
});

// ---------- FAVORITES, NOTIFICATIONS, COMPLAINTS, CONTACT ----------
app.get('/api/favorites', requireAuth, (req: AuthedRequest, res) => {
  const listings = db
    .prepare(
      `SELECT l.* FROM favorites f JOIN listings l ON f.listing_id = l.id
       WHERE f.user_id = ? AND f.listing_id IS NOT NULL`
    )
    .all(req.user!.userId) as Array<Record<string, unknown>>;

  const destinations = db
    .prepare(
      `SELECT d.* FROM favorites f JOIN destinations d ON f.destination_id = d.id
       WHERE f.user_id = ? AND f.destination_id IS NOT NULL`
    )
    .all(req.user!.userId) as Array<Record<string, unknown>>;

  res.json({
    listings: listings.map(formatListingRow),
    destinations: destinations.map((d) => ({ ...d, highlights: safeJson<string[]>(d.highlights_json as string, []) })),
  });
});

app.post('/api/favorites/toggle', requireAuth, (req: AuthedRequest, res) => {
  const { listingId, destinationId } = req.body || {};
  if (listingId) {
    const existing = db
      .prepare('SELECT id FROM favorites WHERE user_id = ? AND listing_id = ?')
      .get(req.user!.userId, Number(listingId)) as { id: number } | undefined;
    if (existing) {
      db.prepare('DELETE FROM favorites WHERE id = ?').run(existing.id);
      res.json({ saved: false });
      return;
    }
    db.prepare('INSERT INTO favorites (user_id, listing_id) VALUES (?, ?)').run(req.user!.userId, Number(listingId));
    res.json({ saved: true });
    return;
  }
  if (destinationId) {
    const existing = db
      .prepare('SELECT id FROM favorites WHERE user_id = ? AND destination_id = ?')
      .get(req.user!.userId, Number(destinationId)) as { id: number } | undefined;
    if (existing) {
      db.prepare('DELETE FROM favorites WHERE id = ?').run(existing.id);
      res.json({ saved: false });
      return;
    }
    db.prepare('INSERT INTO favorites (user_id, destination_id) VALUES (?, ?)').run(req.user!.userId, Number(destinationId));
    res.json({ saved: true });
    return;
  }
  res.status(400).json({ error: 'Listing or destination ID is required.' });
});

app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.user!.userId);
  res.json(rows);
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  if (req.params.id === 'all') {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.userId);
  } else {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
      Number(req.params.id),
      req.user!.userId
    );
  }
  res.json({ ok: true });
});

app.get('/api/complaints', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role === 'admin') {
    res.json(
      db
        .prepare(
          `SELECT c.*, u.full_name as user_name, u.email as user_email
           FROM complaints c JOIN users u ON c.user_id = u.id ORDER BY c.created_at DESC`
        )
        .all()
    );
    return;
  }
  res.json(db.prepare('SELECT * FROM complaints WHERE user_id = ? ORDER BY created_at DESC').all(req.user!.userId));
});

app.post('/api/complaints', requireAuth, (req: AuthedRequest, res) => {
  const { bookingId, subject, description } = req.body || {};
  if (!subject || !description) {
    res.status(400).json({ error: 'Subject and description are required.' });
    return;
  }
  const info = db
    .prepare('INSERT INTO complaints (user_id, booking_id, subject, description) VALUES (?, ?, ?, ?)')
    .run(req.user!.userId, bookingId ? Number(bookingId) : null, subject, description);
  res.status(201).json({ id: Number(info.lastInsertRowid), message: 'Support request logged.' });
});

app.patch('/api/complaints/:id', requireAuth, requireRoles('admin'), (req, res) => {
  const { status, adminNotes } = req.body || {};
  db.prepare('UPDATE complaints SET status = COALESCE(?, status), admin_notes = COALESCE(?, admin_notes) WHERE id = ?').run(
    status || null,
    adminNotes || null,
    Number(req.params.id)
  );
  res.json({ message: 'Complaint updated.' });
});

app.post('/api/contact', (req, res) => {
  const { name, email, subject, message } = req.body || {};
  if (!name || !email || !message) {
    res.status(400).json({ error: 'Name, email, and message are required.' });
    return;
  }
  db.prepare('INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)').run(
    name,
    email,
    subject || 'General Inquiry',
    message
  );
  res.status(201).json({ message: 'Your message has been received by our Smart Local Tourism India Concierge team.' });
});

// ---------- BUSINESS & GUIDE DASHBOARD ----------
app.get('/api/business/dashboard', requireAuth, requireRoles('business', 'guide', 'admin'), (req: AuthedRequest, res) => {
  const userId = req.user!.userId;
  const listings = db
    .prepare('SELECT * FROM listings WHERE owner_user_id = ? ORDER BY created_at DESC')
    .all(userId) as Array<Record<string, unknown>>;

  const bookings = db
    .prepare(
      `SELECT b.*, l.title as listing_title, l.listing_type
       FROM bookings b JOIN listings l ON b.listing_id = l.id
       WHERE l.owner_user_id = ?
       ORDER BY b.created_at DESC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const payments = db
    .prepare(
      `SELECT p.*, b.booking_code, l.title as listing_title
       FROM payments p
       JOIN bookings b ON p.booking_id = b.id
       JOIN listings l ON b.listing_id = l.id
       WHERE l.owner_user_id = ?
       ORDER BY p.created_at DESC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const businessProfile =
    req.user!.role === 'business'
      ? db.prepare('SELECT * FROM business_profiles WHERE user_id = ?').get(userId)
      : db.prepare('SELECT * FROM guide_profiles WHERE user_id = ?').get(userId);

  const totalEarnings = payments
    .filter((p) => p.status === 'captured')
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);

  const monthlyMap = new Map<string, number>();
  for (const p of payments) {
    if (p.status === 'captured') {
      const month = String(p.created_at).slice(0, 7);
      monthlyMap.set(month, (monthlyMap.get(month) || 0) + Number(p.amount || 0));
    }
  }

  const avgRating =
    listings.length > 0
      ? Number((listings.reduce((acc, l) => acc + Number(l.rating_avg || 0), 0) / listings.length).toFixed(1))
      : 0;

  res.json({
    profile: businessProfile,
    stats: {
      totalListings: listings.length,
      totalBookings: bookings.length,
      pendingBookings: bookings.filter((b) => b.status === 'pending_approval' || b.status === 'pending_payment').length,
      confirmedBookings: bookings.filter((b) => b.status === 'confirmed').length,
      completedBookings: bookings.filter((b) => b.status === 'completed').length,
      totalEarnings,
      avgRating,
    },
    monthlyRevenue: Array.from(monthlyMap.entries()).map(([month, revenue]) => ({ month, revenue })),
    listings: listings.map((l) => ({
      ...formatListingRow(l),
      blockedDates: db.prepare('SELECT blocked_date, reason FROM availability_blocks WHERE listing_id = ?').all(l.id),
    })),
    bookings,
    payments,
  });
});

app.put('/api/business/profile', requireAuth, requireRoles('business', 'guide'), (req: AuthedRequest, res) => {
  if (req.user!.role === 'business') {
    const { businessName, category, address, location, description, licenseDocRef } = req.body || {};
    db.prepare(
      `UPDATE business_profiles SET
         business_name = COALESCE(?, business_name),
         category = COALESCE(?, category),
         address = COALESCE(?, address),
         location = COALESCE(?, location),
         description = COALESCE(?, description),
         license_doc_ref = COALESCE(?, license_doc_ref)
       WHERE user_id = ?`
    ).run(businessName || null, category || null, address || null, location || null, description || null, licenseDocRef || null, req.user!.userId);
  } else {
    const { location, languages, yearsExperience, expertise, bio, tourPrice, isAvailable } = req.body || {};
    db.prepare(
      `UPDATE guide_profiles SET
         location = COALESCE(?, location),
         languages_json = COALESCE(?, languages_json),
         years_experience = COALESCE(?, years_experience),
         expertise = COALESCE(?, expertise),
         bio = COALESCE(?, bio),
         tour_price = COALESCE(?, tour_price),
         is_available = COALESCE(?, is_available)
       WHERE user_id = ?`
    ).run(
      location || null,
      languages ? JSON.stringify(languages) : null,
      yearsExperience !== undefined ? Number(yearsExperience) : null,
      expertise || null,
      bio || null,
      tourPrice !== undefined ? Number(tourPrice) : null,
      isAvailable !== undefined ? (isAvailable ? 1 : 0) : null,
      req.user!.userId
    );
  }
  res.json({ message: 'Business/Guide profile updated.' });
});

// ---------- ADMIN DASHBOARD & ANALYTICS ----------
app.get('/api/admin/dashboard', requireAuth, requireRoles('admin'), (_req, res) => {
  const totalTourists = (db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'tourist'`).get() as { c: number }).c;
  const totalBusinesses = (db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'business'`).get() as { c: number }).c;
  const totalGuides = (db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'guide'`).get() as { c: number }).c;
  const totalDestinations = (db.prepare('SELECT COUNT(*) as c FROM destinations').get() as { c: number }).c;
  const totalListings = (db.prepare('SELECT COUNT(*) as c FROM listings').get() as { c: number }).c;
  const totalBookings = (db.prepare('SELECT COUNT(*) as c FROM bookings').get() as { c: number }).c;
  const totalRevenue =
    (db.prepare(`SELECT COALESCE(SUM(amount), 0) as s FROM payments WHERE status = 'captured'`).get() as { s: number }).s;

  const pendingBusinesses = (
    db.prepare(`SELECT COUNT(*) as c FROM business_profiles WHERE verification_status = 'pending'`).get() as { c: number }
  ).c;
  const pendingGuides = (
    db.prepare(`SELECT COUNT(*) as c FROM guide_profiles WHERE verification_status = 'pending'`).get() as { c: number }
  ).c;

  const monthlyBookings = db
    .prepare(
      `SELECT substr(created_at, 1, 7) as month, COUNT(*) as bookingsCount, COALESCE(SUM(total_amount), 0) as revenue
       FROM bookings WHERE status != 'cancelled'
       GROUP BY substr(created_at, 1, 7)
       ORDER BY month ASC`
    )
    .all();

  const popularDestinations = db
    .prepare(
      `SELECT d.name, COUNT(b.id) as bookingsCount, COALESCE(SUM(b.total_amount), 0) as revenue
       FROM destinations d
       LEFT JOIN listings l ON l.destination_id = d.id
       LEFT JOIN bookings b ON b.listing_id = l.id AND b.status != 'cancelled'
       GROUP BY d.id
       ORDER BY bookingsCount DESC, d.rating_avg DESC`
    )
    .all();

  const topListings = db
    .prepare(
      `SELECT l.id, l.title, l.listing_type, l.location, l.rating_avg, COUNT(b.id) as bookingsCount, COALESCE(SUM(b.total_amount), 0) as revenue
       FROM listings l
       LEFT JOIN bookings b ON b.listing_id = l.id AND b.status != 'cancelled'
       GROUP BY l.id
       ORDER BY bookingsCount DESC, l.rating_avg DESC
       LIMIT 8`
    )
    .all();

  const reviews = db
    .prepare(
      `SELECT r.*, u.full_name as reviewer_name, l.title as listing_title
       FROM reviews r
       JOIN users u ON r.tourist_id = u.id
       JOIN listings l ON r.listing_id = l.id
       ORDER BY r.created_at DESC`
    )
    .all();

  const allListings = db
    .prepare(
      `SELECT l.*, u.full_name as owner_name
       FROM listings l JOIN users u ON l.owner_user_id = u.id
       ORDER BY l.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    stats: {
      totalTourists,
      totalBusinesses,
      totalGuides,
      totalDestinations,
      totalListings,
      totalBookings,
      totalRevenue,
      pendingVerifications: pendingBusinesses + pendingGuides,
    },
    analytics: {
      monthlyBookings,
      popularDestinations,
      topListings,
    },
    reviews,
    listings: allListings.map(formatListingRow),
  });
});

app.get('/api/admin/users', requireAuth, requireRoles('admin'), (_req, res) => {
  const users = db
    .prepare('SELECT id, full_name, email, phone, role, is_active, email_verified, created_at FROM users ORDER BY created_at DESC')
    .all();
  res.json(users);
});

app.patch('/api/admin/users/:id/status', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  const { isActive } = req.body || {};
  if (targetId === req.user!.userId) {
    res.status(400).json({ error: 'Cannot deactivate your own active admin session.' });
    return;
  }
  db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(isActive ? 1 : 0, targetId);
  res.json({ message: `User ${isActive ? 'activated' : 'deactivated'}.` });
});

app.get('/api/admin/businesses', requireAuth, requireRoles('admin'), (_req, res) => {
  const businesses = db
    .prepare(
      `SELECT bp.*, u.email, u.phone, u.is_active, 'business' as applicant_type
       FROM business_profiles bp JOIN users u ON bp.user_id = u.id
       ORDER BY bp.created_at DESC`
    )
    .all();

  const guides = db
    .prepare(
      `SELECT gp.*, u.full_name as owner_name, u.full_name as business_name, u.email, u.phone, u.is_active, 'guide' as applicant_type
       FROM guide_profiles gp JOIN users u ON gp.user_id = u.id
       ORDER BY gp.created_at DESC`
    )
    .all();

  res.json({ businesses, guides });
});

app.patch('/api/admin/businesses/:id/verification', requireAuth, requireRoles('admin'), (req, res) => {
  const profileId = Number(req.params.id);
  const { status, applicantType = 'business', rejectionReason = '' } = req.body || {};
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    res.status(400).json({ error: 'Invalid verification status.' });
    return;
  }

  if (applicantType === 'guide') {
    const gp = db.prepare('SELECT user_id FROM guide_profiles WHERE id = ?').get(profileId) as { user_id: number } | undefined;
    if (!gp) {
      res.status(404).json({ error: 'Guide profile not found.' });
      return;
    }
    db.prepare('UPDATE guide_profiles SET verification_status = ? WHERE id = ?').run(status, profileId);
    db.prepare('UPDATE listings SET is_verified = ? WHERE owner_user_id = ?').run(status === 'approved' ? 1 : 0, gp.user_id);
    createNotification(
      gp.user_id,
      `Guide Verification ${status.toUpperCase()}`,
      status === 'approved'
        ? 'Your tour guide profile is verified and your services are now live.'
        : `Your guide verification was updated to ${status}. ${rejectionReason}`,
      'verification',
      '/business'
    );
  } else {
    const bp = db.prepare('SELECT user_id, business_name FROM business_profiles WHERE id = ?').get(profileId) as
      | { user_id: number; business_name: string }
      | undefined;
    if (!bp) {
      res.status(404).json({ error: 'Business profile not found.' });
      return;
    }
    db.prepare('UPDATE business_profiles SET verification_status = ?, rejection_reason = ? WHERE id = ?').run(
      status,
      rejectionReason,
      profileId
    );
    db.prepare('UPDATE listings SET is_verified = ? WHERE owner_user_id = ?').run(status === 'approved' ? 1 : 0, bp.user_id);
    createNotification(
      bp.user_id,
      `Business Verification ${status.toUpperCase()}`,
      status === 'approved'
        ? `${bp.business_name} is approved! Your listings are now visible to tourists.`
        : `${bp.business_name} verification status: ${status}. ${rejectionReason}`,
      'verification',
      '/business'
    );
  }

  broadcastRealtimeEvent('verification_changed', { profileId, applicantType, status });
  res.json({ message: `Verification updated to ${status}.` });
});

app.delete('/api/admin/reviews/:id', requireAuth, requireRoles('admin'), (req, res) => {
  const rev = db.prepare('SELECT listing_id FROM reviews WHERE id = ?').get(Number(req.params.id)) as
    | { listing_id: number }
    | undefined;
  if (!rev) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  db.prepare('DELETE FROM reviews WHERE id = ?').run(Number(req.params.id));
  const agg = db
    .prepare('SELECT AVG(rating) as avg_rating, COUNT(*) as cnt FROM reviews WHERE listing_id = ?')
    .get(rev.listing_id) as { avg_rating: number | null; cnt: number };
  db.prepare('UPDATE listings SET rating_avg = ?, review_count = ? WHERE id = ?').run(
    agg.avg_rating ? Number(agg.avg_rating.toFixed(1)) : 4.7,
    agg.cnt,
    rev.listing_id
  );
  res.json({ message: 'Review removed.' });
});

// ---------- AI RECOMMENDATIONS & SMART TRAVEL PLANNER ----------
app.post('/api/ai/recommendations', optionalAuth, async (req: AuthedRequest, res) => {
  const { interests = ['Heritage', 'Coffee Estates'], budgetMax = 6000, location = '' } = req.body || {};
  let historyTitles: string[] = [];
  if (req.user) {
    const prev = db
      .prepare('SELECT l.title FROM bookings b JOIN listings l ON b.listing_id = l.id WHERE b.tourist_id = ? LIMIT 5')
      .all(req.user.userId) as Array<{ title: string }>;
    historyTitles = prev.map((p) => p.title);
  }
  const recommendations = await generateRecommendations({
    interests: Array.isArray(interests) ? interests : ['Heritage'],
    budgetMax: Number(budgetMax) || 6000,
    location,
    historyTitles,
  });
  res.json({ items: recommendations });
});

app.post('/api/ai/itinerary', optionalAuth, async (req: AuthedRequest, res) => {
  const { originLocation = '', destination, startDate, endDate, budgetInr = 15000, travelers = 2, interests = ['Heritage', 'Local Food'] } =
    req.body || {};
  if (!destination || !startDate || !endDate) {
    res.status(400).json({ error: 'Destination, start date, and end date are required.' });
    return;
  }

  const itinerary = await generateSmartItinerary({
    originLocation: originLocation ? String(originLocation) : '',
    destination: String(destination),
    startDate: String(startDate),
    endDate: String(endDate),
    budgetInr: Number(budgetInr) || 15000,
    travelers: Number(travelers) || 2,
    interests: Array.isArray(interests) && interests.length ? interests : ['Heritage', 'Local Cuisine'],
  });

  const info = db
    .prepare(
      `INSERT INTO travel_itineraries (user_id, destination_name, start_date, end_date, budget_inr, travelers_count, interests_json, itinerary_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user?.userId || null,
      String(destination),
      String(startDate),
      String(endDate),
      Number(budgetInr) || 15000,
      Number(travelers) || 2,
      JSON.stringify(interests),
      JSON.stringify(itinerary)
    );

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    ...itinerary,
  });
});

app.get('/api/ai/itineraries', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM travel_itineraries WHERE user_id = ? ORDER BY created_at DESC LIMIT 10')
    .all(req.user!.userId) as Array<Record<string, unknown>>;
  res.json(
    rows.map((r) => ({
      ...r,
      interests: safeJson<string[]>(r.interests_json as string, []),
      plan: safeJson<Record<string, unknown>>(r.itinerary_json as string, {}),
    }))
  );
});

app.post('/api/ai/search-insights', rateLimit(30, 60_000), async (req, res) => {
  const { destination = 'India', query } = req.body || {};
  const cleanQuery = String(query || '').trim();
  const cleanDestination = String(destination || 'India').trim();
  if (!cleanQuery) {
    res.status(400).json({ error: 'Search query is required.' });
    return;
  }
  try {
    const result = await generateSearchGroundedInsights({
      destination: cleanDestination,
      query: cleanQuery,
    });
    res.json(result);
  } catch (err) {
    const message = extractGeminiErrorMessage(err, 'Unable to fetch Search-grounded travel insights.');
    const status = message.includes('not configured') ? 503 : message.includes('429') ? 429 : 502;
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/maps-insights', rateLimit(30, 60_000), async (req, res) => {
  const { destination = 'India', query, lat, lng } = req.body || {};
  const cleanQuery = String(query || '').trim();
  const cleanDestination = String(destination || 'India').trim();
  if (!cleanQuery) {
    res.status(400).json({ error: 'Location query is required.' });
    return;
  }
  try {
    const parsedLat = typeof lat === 'number' ? lat : Number(lat);
    const parsedLng = typeof lng === 'number' ? lng : Number(lng);
    const hasCoords = Number.isFinite(parsedLat) && Number.isFinite(parsedLng) && lat !== '' && lng !== '' && lat !== null && lng !== null;
    const result = await generateMapsGroundedInsights({
      destination: cleanDestination,
      query: cleanQuery,
      lat: hasCoords ? parsedLat : undefined,
      lng: hasCoords ? parsedLng : undefined,
    });
    res.json(result);
  } catch (err) {
    const message = extractGeminiErrorMessage(err, 'Unable to fetch Maps-grounded local recommendations.');
    const status = message.includes('not configured') ? 503 : message.includes('429') ? 429 : 502;
    res.status(status).json({ error: message });
  }
});

// ---------- VITE / STATIC SERVING ----------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/live' });
  wss.on('error', (err) => {
    console.warn('WebSocket server warning:', err instanceof Error ? err.message : err);
  });

  wss.on('connection', async (clientWs, req) => {
    const ai = createGeminiClient();
    if (!ai) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            message: 'Real-time Gemini voice concierge requires GEMINI_API_KEY configured on the server.',
          })
        );
        clientWs.close();
      }
      return;
    }

    const reqUrl = new URL(req.url || '/ws/live', 'http://localhost');
    const destinationCtx = reqUrl.searchParams.get('destination')?.trim() || 'India';
    const langCtx = reqUrl.searchParams.get('lang')?.trim() || 'en';

    const langNames: Record<string, string> = {
      en: 'English',
      kn: 'Kannada (or English if the traveller speaks English)',
      hi: 'Hindi (or English if the traveller speaks English)',
      ta: 'Tamil (or English if the traveller speaks English)',
      mr: 'Marathi (or English if the traveller speaks English)',
    };

    let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    let isClosed = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      liveSession = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Puck' },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction:
            `You are a warm, knowledgeable live voice concierge for the Smart Local Tourism Business Portal across India. ` +
            `Currently helping a traveller interested in: ${destinationCtx}. Preferred language: ${langNames[langCtx] || 'English'}. ` +
            `Keep spoken replies natural, concise (2-4 sentences), culturally respectful, and focused on verified local homestays, heritage walks, certified tour guides, seasonal travel timing, and authentic community food in India.`,
        },
        callbacks: {
          onopen: () => {
            safeSend({ type: 'ready', model: 'gemini-3.8-live', destination: destinationCtx });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (!content) return;

            if (content.interrupted) {
              safeSend({ type: 'interrupted' });
            }
            if (content.inputTranscription?.text) {
              safeSend({ type: 'input_transcript', text: content.inputTranscription.text });
            }
            if (content.outputTranscription?.text) {
              safeSend({ type: 'output_transcript', text: content.outputTranscription.text });
            }
            const parts = content.modelTurn?.parts || [];
            for (const part of parts) {
              if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/pcm')) {
                safeSend({
                  type: 'audio',
                  data: part.inlineData.data,
                  mimeType: part.inlineData.mimeType,
                });
              }
            }
            if (content.turnComplete) {
              safeSend({ type: 'turn_complete' });
            }
          },
          onerror: (err: unknown) => {
            const msg = extractGeminiErrorMessage(err, 'Live voice session encountered an error.');
            safeSend({ type: 'error', message: msg });
          },
          onclose: () => {
            safeSend({ type: 'session_closed' });
            if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });
    } catch (err) {
      safeSend({
        type: 'error',
        message: extractGeminiErrorMessage(err, 'Unable to start real-time voice session.'),
      });
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (isClosed || !liveSession) return;
      try {
        const parsed = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          text?: string;
          mimeType?: string;
        };
        if (parsed.type === 'audio' && typeof parsed.data === 'string' && parsed.data.length > 0) {
          liveSession.sendRealtimeInput({
            audio: {
              data: parsed.data,
              mimeType: parsed.mimeType || 'audio/pcm;rate=16000',
            },
          });
        } else if (parsed.type === 'text' && typeof parsed.text === 'string' && parsed.text.trim()) {
          liveSession.sendClientContent({
            turns: parsed.text.trim(),
            turnComplete: true,
          });
        }
      } catch (err) {
        safeSend({
          type: 'error',
          message: err instanceof Error ? err.message : 'Invalid voice client payload.',
        });
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      try {
        liveSession?.close();
      } catch {
        // ignore close race
      }
      liveSession = null;
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Local Tourism Business Portal listening on http://localhost:${PORT}`);
  });
}

startServer();
