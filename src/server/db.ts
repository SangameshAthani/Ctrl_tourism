import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';

const dbPath = path.resolve(process.cwd(), 'tourism.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('tourist', 'business', 'guide', 'admin')),
      avatar_url TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      email_verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tourist_profiles (
      user_id INTEGER PRIMARY KEY,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      preferred_budget TEXT NOT NULL DEFAULT 'midrange',
      interests_json TEXT NOT NULL DEFAULT '["Heritage","Coffee Estates","Local Cuisine"]',
      city TEXT DEFAULT 'Bengaluru',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS business_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      owner_name TEXT NOT NULL,
      business_name TEXT NOT NULL,
      category TEXT NOT NULL,
      address TEXT NOT NULL,
      location TEXT NOT NULL,
      description TEXT NOT NULL,
      license_doc_ref TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending', 'approved', 'rejected')),
      rejection_reason TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS guide_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      location TEXT NOT NULL,
      languages_json TEXT NOT NULL DEFAULT '["English","Kannada"]',
      years_experience INTEGER NOT NULL DEFAULT 1,
      expertise TEXT NOT NULL,
      bio TEXT NOT NULL,
      tour_price REAL NOT NULL DEFAULT 1800,
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending', 'approved', 'rejected')),
      is_available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS destinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      region TEXT NOT NULL,
      district TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      highlights_json TEXT NOT NULL DEFAULT '[]',
      best_season TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      image_url TEXT NOT NULL,
      rating_avg REAL NOT NULL DEFAULT 4.8,
      review_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      destination_id INTEGER NOT NULL,
      listing_type TEXT NOT NULL CHECK(listing_type IN ('homestay', 'guide', 'cultural', 'restaurant')),
      category_label TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      description TEXT NOT NULL,
      location TEXT NOT NULL,
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      price_per_unit REAL NOT NULL,
      price_unit TEXT NOT NULL CHECK(price_unit IN ('night', 'day', 'person', 'experience')),
      max_guests INTEGER NOT NULL DEFAULT 4,
      amenities_json TEXT NOT NULL DEFAULT '[]',
      languages_json TEXT NOT NULL DEFAULT '["English","Kannada"]',
      images_json TEXT NOT NULL DEFAULT '[]',
      contact_phone TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      experience_years INTEGER DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_verified INTEGER NOT NULL DEFAULT 1,
      rating_avg REAL NOT NULL DEFAULT 4.7,
      review_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS availability_blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL,
      blocked_date TEXT NOT NULL,
      reason TEXT DEFAULT 'Unavailable',
      UNIQUE(listing_id, blocked_date),
      FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT NOT NULL UNIQUE,
      tourist_id INTEGER NOT NULL,
      listing_id INTEGER NOT NULL,
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      guests_count INTEGER NOT NULL DEFAULT 2,
      guest_name TEXT NOT NULL,
      guest_email TEXT NOT NULL,
      guest_phone TEXT NOT NULL,
      special_requests TEXT DEFAULT '',
      unit_price REAL NOT NULL,
      units_count INTEGER NOT NULL,
      tax_amount REAL NOT NULL,
      total_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_payment' CHECK(status IN ('pending_payment', 'pending_approval', 'confirmed', 'completed', 'cancelled', 'rejected')),
      payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid', 'paid', 'failed', 'refunded')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (tourist_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      gateway TEXT NOT NULL DEFAULT 'razorpay_test',
      razorpay_order_id TEXT NOT NULL,
      razorpay_payment_id TEXT DEFAULT '',
      razorpay_signature TEXT DEFAULT '',
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      method TEXT DEFAULT 'card',
      status TEXT NOT NULL DEFAULT 'created' CHECK(status IN ('created', 'captured', 'failed', 'refunded')),
      refund_status TEXT NOT NULL DEFAULT 'none' CHECK(refund_status IN ('none', 'initiated', 'processed')),
      receipt_number TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL,
      booking_id INTEGER NOT NULL UNIQUE,
      tourist_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      photo_url TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
      FOREIGN KEY (tourist_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      listing_id INTEGER,
      destination_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
      FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      link TEXT DEFAULT '/dashboard',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      booking_id INTEGER,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'in_review', 'resolved')),
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS travel_itineraries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      destination_name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      budget_inr REAL NOT NULL,
      travelers_count INTEGER NOT NULL DEFAULT 2,
      interests_json TEXT NOT NULL,
      itinerary_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_listings_dest ON listings(destination_id);
    CREATE INDEX IF NOT EXISTS idx_listings_type ON listings(listing_type);
    CREATE INDEX IF NOT EXISTS idx_bookings_tourist ON bookings(tourist_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_listing ON bookings(listing_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_listing ON reviews(listing_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
  `);

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count === 0) {
    seedDatabase();
  }

  const hasJaipur = db.prepare("SELECT id FROM destinations WHERE slug = 'jaipur'").get();
  if (!hasJaipur) {
    seedPanIndiaExpansion();
  }
}

function seedDatabase() {
  const demoPassHash = bcrypt.hashSync('Demo@1234', 10);
  const adminPassHash = bcrypt.hashSync('Admin@1234', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, phone, password_hash, role, avatar_url, is_active, email_verified)
    VALUES (?, ?, ?, ?, ?, ?, 1, 1)
  `);

  const touristId = Number(insertUser.run(
    'Ananya Rao',
    'ananya.rao@example.com',
    '+91 98450 11223',
    demoPassHash,
    'tourist',
    '/src/assets/images/guide_heritage_portrait_1794641352421.jpg'
  ).lastInsertRowid);

  const tourist2Id = Number(insertUser.run(
    'Karthik Kulkarni',
    'karthik.k@example.com',
    '+91 99001 44556',
    demoPassHash,
    'tourist',
    ''
  ).lastInsertRowid);

  const bizOwner1Id = Number(insertUser.run(
    'Vikram Bopaiah',
    'vikram.estate@example.com',
    '+91 94481 77889',
    demoPassHash,
    'business',
    ''
  ).lastInsertRowid);

  const bizOwner2Id = Number(insertUser.run(
    'Meenakshi Hegde',
    'meenakshi.craft@example.com',
    '+91 94490 22334',
    demoPassHash,
    'business',
    ''
  ).lastInsertRowid);

  const bizPendingId = Number(insertUser.run(
    'Suresh Gowda',
    'suresh.malnad@example.com',
    '+91 97412 55667',
    demoPassHash,
    'business',
    ''
  ).lastInsertRowid);

  const guide1Id = Number(insertUser.run(
    'Raghavendra Acharya',
    'raghav.hampi@example.com',
    '+91 98802 33445',
    demoPassHash,
    'guide',
    '/src/assets/images/guide_heritage_portrait_1794641352421.jpg'
  ).lastInsertRowid);

  const guide2Id = Number(insertUser.run(
    'Divya Shetty',
    'divya.coastal@example.com',
    '+91 98441 66778',
    demoPassHash,
    'guide',
    ''
  ).lastInsertRowid);

  db.prepare(`
    INSERT INTO users (full_name, email, phone, password_hash, role, avatar_url, is_active, email_verified)
    VALUES (?, ?, ?, ?, 'admin', '', 1, 1)
  `).run('Portal Administrator', 'admin@smarttourism.in', '+91 80 2222 4500', adminPassHash);

  db.prepare(`INSERT INTO tourist_profiles (user_id, preferred_language, preferred_budget, interests_json, city) VALUES (?, 'en', 'midrange', ?, 'Bengaluru')`)
    .run(touristId, JSON.stringify(['Coffee Estates', 'Heritage', 'Traditional Cuisine']));
  db.prepare(`INSERT INTO tourist_profiles (user_id, preferred_language, preferred_budget, interests_json, city) VALUES (?, 'kn', 'luxury', ?, 'Mysuru')`)
    .run(tourist2Id, JSON.stringify(['Temples', 'Artisans', 'Coastal']));

  const insertBiz = db.prepare(`
    INSERT INTO business_profiles (user_id, owner_name, business_name, category, address, location, description, license_doc_ref, verification_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertBiz.run(
    bizOwner1Id,
    'Vikram Bopaiah',
    'Kodagu Mist Estate & Stays',
    'Homestay',
    'Madikeri-Siddapur Road, Galibeedu Village',
    'Coorg',
    'Third-generation family-owned arabica coffee estate offering authentic Kodava hospitality, farm-to-table meals, and guided spice walks.',
    'KAR-TOUR-HS-2024-8841',
    'approved'
  );
  insertBiz.run(
    bizOwner2Id,
    'Meenakshi Hegde',
    'Kala Sangama Heritage Guild',
    'Cultural Experience',
    'Devaraja Urs Heritage Lane, Mysuru',
    'Mysuru',
    'Collective of Channapatna lacquerware artisans, silk weavers, and Yakshagana artists hosting immersive hands-on workshops.',
    'KAR-CULT-2024-3190',
    'approved'
  );
  insertBiz.run(
    bizPendingId,
    'Suresh Gowda',
    'Mullayanagiri Cloud Ridge Homestay',
    'Homestay',
    'Kaimara Estate Road, Chikkamagaluru',
    'Chikkamagaluru',
    'Mountain ridge stone cottages overlooking coffee valleys with campfire evenings and Malnad breakfast spreads.',
    'KAR-TOUR-HS-2026-1029',
    'pending'
  );

  const insertGuide = db.prepare(`
    INSERT INTO guide_profiles (user_id, location, languages_json, years_experience, expertise, bio, tour_price, verification_status, is_available)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertGuide.run(
    guide1Id,
    'Hampi',
    JSON.stringify(['English', 'Kannada', 'Hindi']),
    11,
    'Vijayanagara Architecture, Epigraphy & Badami Cave Temples',
    'ASI-certified heritage storyteller specializing in Vijayanagara ruins, acoustic pillars, and sunrise boulder trails across Hampi and Badami.',
    2200,
    'approved'
  );
  insertGuide.run(
    guide2Id,
    'Gokarna',
    JSON.stringify(['English', 'Kannada', 'Tulu', 'Hindi']),
    7,
    'Coastal Headland Treks, Udupi Temple Cuisine & Folk Traditions',
    'Coastal naturalist and cultural chronicler leading Gokarna beach-to-beach cliff trails and Udupi temple-kitchen food walks.',
    1850,
    'approved'
  );

  const insertDest = db.prepare(`
    INSERT INTO destinations (name, slug, region, district, tagline, description, highlights_json, best_season, lat, lng, image_url, rating_avg, review_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const coorgId = Number(insertDest.run(
    'Coorg (Kodagu)',
    'coorg',
    'Western Ghats',
    'Kodagu',
    'Misty coffee valleys, cardamom trails, and Kodava heritage homestays',
    'Nestled high in the Western Ghats, Kodagu invites travellers into shade-grown arabica estates, roaring monsoon waterfalls, and warm Kodava family dining.',
    JSON.stringify(['Abbey Falls', 'Raja’s Seat', 'Dubare River Camp', 'Namdroling Monastery']),
    'October – March',
    12.3375,
    75.8069,
    '/src/assets/images/hero_coorg_hills_1794641349443.jpg',
    4.9,
    128
  ).lastInsertRowid);

  const hampiId = Number(insertDest.run(
    'Hampi',
    'hampi',
    'Tungabhadra Basin',
    'Vijayanagara',
    'UNESCO stone chariots, boulder horizons, and sacred river ghats',
    'Explore the dramatic 14th-century capital of the Vijayanagara Empire—carved granite mandapas, musical pillars, and sunset coracle crossings on the Tungabhadra.',
    JSON.stringify(['Vittala Stone Chariot', 'Virupaksha Temple', 'Matanga Hill Sunrise', 'Tungabhadra Coracles']),
    'November – February',
    15.3350,
    76.4600,
    '/src/assets/images/dest_hampi_ruins_1794641350116.jpg',
    4.9,
    164
  ).lastInsertRowid);

  const chikId = Number(insertDest.run(
    'Chikkamagaluru',
    'chikkamagaluru',
    'Malnad Hills',
    'Chikkamagaluru',
    'Birthplace of Indian coffee, mist ridges, and heritage estate bungalows',
    'From Mullayanagiri’s cloud-kissed summit to 100-year-old laterite plantation bungalows, Chikkamagaluru blends highland trekking with serene estate living.',
    JSON.stringify(['Mullayanagiri Peak', 'Baba Budangiri', 'Hebbe Falls', 'Belavadi Hoysala Temple']),
    'September – March',
    13.3161,
    75.7720,
    '/src/assets/images/homestay_malnad_estate_1794641350783.jpg',
    4.8,
    92
  ).lastInsertRowid);

  const mysuruId = Number(insertDest.run(
    'Mysuru',
    'mysuru',
    'Old Mysore Heritage',
    'Mysuru',
    'Royal palaces, silk looms, sandalwood crafts, and fragrant markets',
    'A living cultural capital celebrated for illuminated palace architecture, GI-tagged Mysuru silk, Channapatna woodcraft, and morning Ashtanga & Filter Kaapi rituals.',
    JSON.stringify(['Mysuru Palace', 'Devaraja Flower Market', 'Chamundi Hill', 'Channapatna Craft Trail']),
    'October – February',
    12.2958,
    76.6394,
    '/src/assets/images/culture_karnataka_craft_1794641351736.jpg',
    4.8,
    115
  ).lastInsertRowid);

  const gokarnaId = Number(insertDest.run(
    'Gokarna',
    'gokarna',
    'Karavali Coast',
    'Uttara Kannada',
    'Crescent coves, cliff-top coastal trails, and serene temple lanes',
    'Quiet Arabian Sea coves framed by lush laterite cliffs make Gokarna ideal for slow coastal homestays, cliff hikes between Om and Paradise beaches, and sunset kayaking.',
    JSON.stringify(['Om Beach', 'Kudle Cliff Trail', 'Mahabaleshwar Temple', 'Mirjan Fort']),
    'October – March',
    14.5479,
    74.3188,
    '/src/assets/images/dest_gokarna_coast_1794641352387.jpg',
    4.7,
    89
  ).lastInsertRowid);

  const udupiId = Number(insertDest.run(
    'Udupi',
    'udupi',
    'Tulu Nadu Coast',
    'Udupi',
    'Ancient Sri Krishna Matha, island basalt cliffs, and temple cuisine',
    'Discover Tulu Nadu’s coastal rhythm—columnar volcanic rocks at St. Mary’s Island, nocturnal Yakshagana folk theatre, and authentic Udupi vegetarian feasts.',
    JSON.stringify(['Sri Krishna Matha', 'St. Mary’s Island', 'Kapu Lighthouse', 'Yakshagana Stage']),
    'November – February',
    13.3409,
    74.7421,
    '/src/assets/images/dest_gokarna_coast_1794641352387.jpg',
    4.8,
    74
  ).lastInsertRowid);

  const badamiId = Number(insertDest.run(
    'Badami',
    'badami',
    'Chalukyan Heartland',
    'Bagalkot',
    'Red-sandstone rock-cut cave temples above tranquil Agastya Lake',
    'Step back to the 6th-century Badami Chalukya dynasty across cliff-carved cave shrines, Pattadakal’s UNESCO temples, and Aihole’s cradle of temple architecture.',
    JSON.stringify(['Badami Cave Temples', 'Agastya Lake', 'Bhootanatha Temples', 'Pattadakal UNESCO Group']),
    'October – February',
    15.9189,
    75.6767,
    '/src/assets/images/dest_hampi_ruins_1794641350116.jpg',
    4.8,
    61
  ).lastInsertRowid);

  const insertListing = db.prepare(`
    INSERT INTO listings (
      owner_user_id, destination_id, listing_type, category_label, title, subtitle, description,
      location, address, lat, lng, price_per_unit, price_unit, max_guests, amenities_json,
      languages_json, images_json, contact_phone, contact_email, experience_years, is_active, is_verified, rating_avg, review_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
  `);

  const l1 = Number(insertListing.run(
    bizOwner1Id, coorgId, 'homestay', 'Estate Homestay',
    'Silver Mist Kodava Heritage Homestay',
    '45-acre organic coffee & pepper estate overlooking Galibeedu valley',
    'Wake to wood-fired Kodava breakfast on a teakwood veranda surrounded by shade-grown coffee and cardamom. Includes an evening guided estate trail and traditional pandi curry or vegetarian jackfruit feast.',
    'Coorg', 'Galibeedu Estate Road, Madikeri, Kodagu 571201', 12.4244, 75.7382,
    4200, 'night', 6,
    JSON.stringify(['Estate Breakfast', 'Wi-Fi', 'Bonfire Courtyard', 'Plantation Walk', 'Free Parking']),
    JSON.stringify(['English', 'Kannada', 'Kodava']),
    JSON.stringify(['/src/assets/images/hero_coorg_hills_1794641349443.jpg', '/src/assets/images/homestay_malnad_estate_1794641350783.jpg']),
    '+91 94481 77889', 'vikram.estate@example.com', 0, 4.9, 2
  ).lastInsertRowid);

  const l2 = Number(insertListing.run(
    bizOwner1Id, chikId, 'homestay', 'Coffee Plantation Cottage',
    'Tulasi Laterite & Teak Estate Bungalow',
    'Restored 1958 Malnad planters cottage amid silver oak forests',
    'Built from hand-dressed laterite stone and Mangaluru clay tiles, Tulasi Cottage offers quiet reading verandas, freshly roasted estate filter coffee, and trail access toward Mullayanagiri.',
    'Chikkamagaluru', 'Aldur-Mudigere Belt, Chikkamagaluru 577111', 13.2850, 75.7120,
    3850, 'night', 4,
    JSON.stringify(['Estate Coffee', 'Wi-Fi', 'Garden Patio', 'Trekking Briefing', 'Home-cooked Dinner']),
    JSON.stringify(['English', 'Kannada', 'Hindi']),
    JSON.stringify(['/src/assets/images/homestay_malnad_estate_1794641350783.jpg', '/src/assets/images/hero_coorg_hills_1794641349443.jpg']),
    '+91 94481 77889', 'vikram.estate@example.com', 0, 4.8, 1
  ).lastInsertRowid);

  const l3 = Number(insertListing.run(
    bizOwner1Id, gokarnaId, 'homestay', 'Coastal Eco-Retreat',
    'Karavali Palm Cove Eco Homestay',
    '3-minute footpath to Om Beach with open-air coastal dining',
    'Locally built mud-and-bamboo cottages shaded by coconut palms right above Om Beach. Ideal for mindful coastal stays, morning cliff walks, and fresh Karavali seafood or sattvic meals.',
    'Gokarna', 'Om Beach Ridge Path, Gokarna 581326', 14.5194, 74.3228,
    2900, 'night', 3,
    JSON.stringify(['Beach Trail Access', 'Wi-Fi', 'Hammock Deck', 'Home-cooked Coastal Meals', 'Kayak Rental']),
    JSON.stringify(['English', 'Kannada', 'Konkani']),
    JSON.stringify(['/src/assets/images/dest_gokarna_coast_1794641352387.jpg']),
    '+91 94481 77889', 'vikram.estate@example.com', 0, 4.7, 1
  ).lastInsertRowid);

  const l4 = Number(insertListing.run(
    bizOwner2Id, hampiId, 'homestay', 'Riverside Heritage Stay',
    'Tungabhadra Boulder & Banyan Courtyard Stay',
    'Quiet stone courtyard rooms steps from Virupaksha Bazaar',
    'Set amid granite boulders near Anegundi’s historic ferry crossing, featuring cool stone interiors, rooftop sunrise views over Virupaksha Gopuram, and bicycle rentals.',
    'Hampi', 'Anegundi Heritage Lane, Hampi 583234', 15.3510, 76.4920,
    3400, 'night', 4,
    JSON.stringify(['Bicycle Rentals', 'Wi-Fi', 'Rooftop Terrace', 'Air Conditioning', 'River Ferry Info']),
    JSON.stringify(['English', 'Kannada', 'Hindi']),
    JSON.stringify(['/src/assets/images/dest_hampi_ruins_1794641350116.jpg']),
    '+91 94490 22334', 'meenakshi.craft@example.com', 0, 4.8, 1
  ).lastInsertRowid);

  const g1 = Number(insertListing.run(
    guide1Id, hampiId, 'guide', 'Certified Heritage Guide',
    'Raghavendra Acharya · Hampi Architectural Walk',
    'Full-day Vijayanagara epigraphy, temples & hidden boulder trails',
    'Go beyond guidebook dates with an ASI-accredited local scholar. Covers Vittala complex acoustics, royal enclosure hydraulics, sunset at Matanga Hill, and village artisan stories.',
    'Hampi', 'Virupaksha Bazaar Gate, Hampi 583239', 15.3350, 76.4600,
    2200, 'day', 8,
    JSON.stringify(['ASI Certified', 'Sunrise / Sunset Timing', 'Custom Pace', 'Photography Spots']),
    JSON.stringify(['English', 'Kannada', 'Hindi']),
    JSON.stringify(['/src/assets/images/guide_heritage_portrait_1794641352421.jpg', '/src/assets/images/dest_hampi_ruins_1794641350116.jpg']),
    '+91 98802 33445', 'raghav.hampi@example.com', 11, 4.9, 1
  ).lastInsertRowid);

  const g2 = Number(insertListing.run(
    guide1Id, badamiId, 'guide', 'Heritage & Cave Temple Guide',
    'Raghavendra Acharya · Badami, Pattadakal & Aihole Circuit',
    '6th-century Chalukyan sculpture, rock-cut caves & Agastya Lake circuit',
    'A deeply researched private day expedition linking Badami’s four sandstone cave temples with UNESCO Pattadakal shrines and Aihole’s early stone experimentation.',
    'Badami', 'Badami Cave Foothills, Bagalkot 587201', 15.9189, 75.6767,
    2400, 'day', 6,
    JSON.stringify(['ASI Certified', 'Archaeology Focus', 'Private Group', 'Heritage Circuit']),
    JSON.stringify(['English', 'Kannada', 'Hindi']),
    JSON.stringify(['/src/assets/images/guide_heritage_portrait_1794641352421.jpg', '/src/assets/images/dest_hampi_ruins_1794641350116.jpg']),
    '+91 98802 33445', 'raghav.hampi@example.com', 11, 4.9, 0
  ).lastInsertRowid);

  const g3 = Number(insertListing.run(
    guide2Id, gokarnaId, 'guide', 'Coastal Naturalist & Guide',
    'Divya Shetty · Gokarna Five-Beach Ridge Trek',
    'Guided cliff-head trek from Belekan to Kudle with coastal ecology',
    'Traverse secluded coves, laterite sea cliffs, and mangrove inlets safely with a local coastal conservationist. Includes coconut-water halt and sunset viewpoint.',
    'Gokarna', 'Belekan Trailhead, Gokarna 581326', 14.5050, 74.3350,
    1850, 'day', 10,
    JSON.stringify(['First-Aid Trained', 'Small Groups', 'Eco Trail', 'Local Storytelling']),
    JSON.stringify(['English', 'Kannada', 'Tulu', 'Hindi']),
    JSON.stringify(['/src/assets/images/dest_gokarna_coast_1794641352387.jpg']),
    '+91 98441 66778', 'divya.coastal@example.com', 7, 4.8, 0
  ).lastInsertRowid);

  const c1 = Number(insertListing.run(
    bizOwner2Id, mysuruId, 'cultural', 'Handicraft Workshop',
    'Channapatna Woodturning & Mysuru Silk Atelier',
    '3-hour hands-on craft immersion with master woodturners & handloom weavers',
    'Spend an afternoon inside a heritage Mysuru courtyard learning vegetable-dye lacquer woodturning from Channapatna artisans and watching pure zari silk weaving on pit looms.',
    'Mysuru', 'Devaraja Urs Heritage Lane, Mysuru 570001', 12.3051, 76.6551,
    1450, 'person', 12,
    JSON.stringify(['Take-home Craft Piece', 'Artisan Tea Break', 'All Materials Included', 'Wheelchair Accessible']),
    JSON.stringify(['English', 'Kannada', 'Hindi']),
    JSON.stringify(['/src/assets/images/culture_karnataka_craft_1794641351736.jpg']),
    '+91 94490 22334', 'meenakshi.craft@example.com', 0, 4.9, 1
  ).lastInsertRowid);

  const c2 = Number(insertListing.run(
    bizOwner1Id, coorgId, 'cultural', 'Traditional Food & Estate Experience',
    'Kodava Kitchen & Single-Estate Coffee Roasting Walk',
    'Bean-to-cup estate harvest walk followed by traditional Kodava cooking class',
    'Pick ripe coffee cherries in season, roast green beans over a clay hearth, and prepare akki otti, bamboo shoot curry, and wild honey desserts with a Kodava family.',
    'Coorg', 'Galibeedu Village, Madikeri 571201', 12.4210, 75.7350,
    1600, 'person', 10,
    JSON.stringify(['4-Course Lunch Included', 'Coffee Tasting', 'Recipe Booklet', 'Vegetarian & Non-Veg']),
    JSON.stringify(['English', 'Kannada', 'Kodava']),
    JSON.stringify(['/src/assets/images/hero_coorg_hills_1794641349443.jpg', '/src/assets/images/homestay_malnad_estate_1794641350783.jpg']),
    '+91 94481 77889', 'vikram.estate@example.com', 0, 4.9, 0
  ).lastInsertRowid);

  const c3 = Number(insertListing.run(
    bizOwner2Id, udupiId, 'cultural', 'Traditional Dance & Music',
    'Tulu Nadu Yakshagana Backstage & Temple Kitchen Trail',
    'Meet Yakshagana performers during elaborate makeup & enjoy an Udupi feast',
    'Witness centuries-old coastal dance-drama preparations backstage—natural face pigments, wooden headgear carving, and live chende percussion—followed by an authentic banana-leaf supper.',
    'Udupi', 'Car Street Courtyard, Udupi 576101', 13.3409, 74.7520,
    1750, 'person', 15,
    JSON.stringify(['Backstage Access', 'Traditional Dinner', 'Live Percussion Intro', 'Cultural Interpreter']),
    JSON.stringify(['English', 'Kannada', 'Tulu']),
    JSON.stringify(['/src/assets/images/culture_karnataka_craft_1794641351736.jpg']),
    '+91 94490 22334', 'meenakshi.craft@example.com', 0, 4.8, 0
  ).lastInsertRowid);

  const r1 = Number(insertListing.run(
    bizOwner2Id, udupiId, 'restaurant', 'Local Heritage Restaurant',
    'Sagara Banana-Leaf Heritage Kitchen',
    'Heirloom Udupi & Karavali seasonal tasting thali on fresh plantain leaves',
    'Family-run culinary house serving heritage coastal dishes—neer dosa, patrode, jackfruit seed sambar, and cold-pressed coconut desserts—prepared using zero refined oils.',
    'Udupi', 'Ratha Beedi, Udupi 576101', 13.3418, 74.7515,
    650, 'person', 20,
    JSON.stringify(['100% Heirloom Recipes', 'Vegan Friendly', 'Seated Banana-Leaf Service', 'Filter Kaapi']),
    JSON.stringify(['English', 'Kannada', 'Tulu', 'Hindi']),
    JSON.stringify(['/src/assets/images/culture_karnataka_craft_1794641351736.jpg']),
    '+91 94490 22334', 'meenakshi.craft@example.com', 0, 4.8, 0
  ).lastInsertRowid);

  // Seed completed & confirmed bookings for Ananya (touristId) so Reviews, Receipts & Dashboards work immediately
  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      booking_code, tourist_id, listing_id, check_in, check_out, guests_count,
      guest_name, guest_email, guest_phone, special_requests, unit_price, units_count, tax_amount, total_amount,
      status, payment_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const b1 = Number(insertBooking.run(
    'SLT-20261012-4810', touristId, l1, '2026-10-12', '2026-10-14', 2,
    'Ananya Rao', 'ananya.rao@example.com', '+91 98450 11223',
    'Early check-in if available; vegetarian Kodava dinner preferred.',
    4200, 2, 1008, 9408, 'completed', 'paid', '2026-10-01 10:15:00'
  ).lastInsertRowid);

  const b2 = Number(insertBooking.run(
    'SLT-20261124-7392', touristId, c1, '2026-11-24', '2026-11-24', 2,
    'Ananya Rao', 'ananya.rao@example.com', '+91 98450 11223',
    'Interested in natural indigo dyeing demo.',
    1450, 2, 348, 3248, 'confirmed', 'paid', '2026-11-10 14:20:00'
  ).lastInsertRowid);

  const b3 = Number(insertBooking.run(
    'SLT-20261018-5521', touristId, l2, '2026-10-18', '2026-10-20', 2,
    'Ananya Rao', 'ananya.rao@example.com', '+91 98450 11223',
    'Morning coffee roasting demo.',
    3850, 2, 924, 8624, 'completed', 'paid', '2026-10-05 09:00:00'
  ).lastInsertRowid);

  const b4 = Number(insertBooking.run(
    'SLT-20261128-9104', tourist2Id, g1, '2026-11-28', '2026-11-28', 4,
    'Karthik Kulkarni', 'karthik.k@example.com', '+91 99001 44556',
    'Focus on Vittala Temple acoustics and sunrise hike.',
    2200, 1, 264, 2464, 'pending_approval', 'paid', '2026-11-12 16:40:00'
  ).lastInsertRowid);

  const b5 = Number(insertBooking.run(
    'SLT-20260915-2048', tourist2Id, l4, '2026-09-15', '2026-09-17', 2,
    'Karthik Kulkarni', 'karthik.k@example.com', '+91 99001 44556',
    '',
    3400, 2, 816, 7616, 'completed', 'paid', '2026-09-01 11:10:00'
  ).lastInsertRowid);

  const insertPayment = db.prepare(`
    INSERT INTO payments (booking_id, gateway, razorpay_order_id, razorpay_payment_id, razorpay_signature, amount, currency, method, status, refund_status, receipt_number, created_at)
    VALUES (?, 'razorpay_test', ?, ?, ?, ?, 'INR', ?, 'captured', 'none', ?, ?)
  `);
  insertPayment.run(b1, 'order_test_98a12b', 'pay_test_7718291', 'sig_verified_demo_1', 9408, 'upi', 'RCPT-SLT-2026-4810', '2026-10-01 10:18:00');
  insertPayment.run(b2, 'order_test_44c91d', 'pay_test_8812041', 'sig_verified_demo_2', 3248, 'card', 'RCPT-SLT-2026-7392', '2026-11-10 14:22:00');
  insertPayment.run(b3, 'order_test_11d30e', 'pay_test_6610932', 'sig_verified_demo_3', 8624, 'netbanking', 'RCPT-SLT-2026-5521', '2026-10-05 09:05:00');
  insertPayment.run(b4, 'order_test_55f71a', 'pay_test_9914521', 'sig_verified_demo_4', 2464, 'upi', 'RCPT-SLT-2026-9104', '2026-11-12 16:43:00');
  insertPayment.run(b5, 'order_test_22e19c', 'pay_test_5519081', 'sig_verified_demo_5', 7616, 'card', 'RCPT-SLT-2026-2048', '2026-09-01 11:12:00');

  const insertReview = db.prepare(`
    INSERT INTO reviews (listing_id, booking_id, tourist_id, rating, title, comment, photo_url, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertReview.run(
    l1, b1, touristId, 5,
    'Waking up above the mist in Galibeedu was unforgettable',
    'Vikram and his family welcomed us with hot estate coffee and shared stories of sustainable spice farming. The vegetarian Kodava dinner on the veranda felt deeply personal.',
    '/src/assets/images/hero_coorg_hills_1794641349443.jpg',
    '2026-10-16 09:30:00'
  );
  insertReview.run(
    l4, b5, tourist2Id, 5,
    'Steps from Virupaksha and blissfully peaceful at dawn',
    'Stone courtyard kept the afternoon heat out and bicycles let us explore Anegundi independently.',
    '/src/assets/images/dest_hampi_ruins_1794641350116.jpg',
    '2026-09-19 18:10:00'
  );

  // Note: l2 (b3) is completed for Ananya Rao and does NOT have a review yet — so Ananya can test submitting a brand-new verified review right away!
  // Also seed favorites & notifications
  db.prepare(`INSERT INTO favorites (user_id, listing_id, destination_id) VALUES (?, ?, NULL)`).run(touristId, l1);
  db.prepare(`INSERT INTO favorites (user_id, listing_id, destination_id) VALUES (?, NULL, ?)`).run(touristId, hampiId);

  const insertNotif = db.prepare(`INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?)`);
  insertNotif.run(touristId, 'Booking Confirmed · SLT-20261124-7392', 'Your Channapatna Woodturning & Mysuru Silk Atelier workshop is confirmed for 24 Nov 2026.', 'booking', '/dashboard');
  insertNotif.run(touristId, 'Share your Chikkamagaluru stay review', 'Your stay at Tulasi Laterite & Teak Estate Bungalow is complete. Leave a verified review!', 'review', `/listings/${l2}`);
  insertNotif.run(guide1Id, 'New Guide Request · SLT-20261128-9104', 'Karthik Kulkarni requested a Hampi Architectural Walk for 28 Nov 2026 (4 guests).', 'booking', '/business');
  insertNotif.run(bizOwner1Id, 'Payout Settled · RCPT-SLT-2026-5521', '₹8,624 payment captured for Tulasi Estate Bungalow booking.', 'payment', '/business');

  // Seed a sample complaint for admin queue
  db.prepare(`INSERT INTO complaints (user_id, booking_id, subject, description, status) VALUES (?, ?, ?, ?, 'open')`)
    .run(tourist2Id, b4, 'Clarification on sunrise pick-up point in Hampi', 'Need confirmation whether meeting point is Virupaksha West Gate or Bazaar Courtyard.', 'open');
}

function seedPanIndiaExpansion() {
  const demoPassHash = bcrypt.hashSync('Demo@1234', 10);

  db.prepare(`
    INSERT OR IGNORE INTO users (full_name, email, phone, password_hash, role, avatar_url, is_active, email_verified)
    VALUES (?, ?, ?, ?, ?, ?, 1, 1)
  `).run('Meera Rathore', 'meera.jaipur@example.com', '+91 98290 11442', demoPassHash, 'business', '');

  db.prepare(`
    INSERT OR IGNORE INTO users (full_name, email, phone, password_hash, role, avatar_url, is_active, email_verified)
    VALUES (?, ?, ?, ?, ?, ?, 1, 1)
  `).run('Arjun Nair', 'arjun.kerala@example.com', '+91 98470 55331', demoPassHash, 'guide', '/src/assets/images/guide_heritage_portrait_1794641352421.jpg');

  const meera = db.prepare('SELECT id FROM users WHERE email = ?').get('meera.jaipur@example.com') as { id: number };
  const arjun = db.prepare('SELECT id FROM users WHERE email = ?').get('arjun.kerala@example.com') as { id: number };
  const fallbackOwner = db.prepare('SELECT id FROM users WHERE email = ?').get('vikram.estate@example.com') as { id: number } | undefined;
  const raghav = db.prepare('SELECT id FROM users WHERE email = ?').get('raghav.hampi@example.com') as { id: number } | undefined;
  const meenakshi = db.prepare('SELECT id FROM users WHERE email = ?').get('meenakshi.craft@example.com') as { id: number } | undefined;

  const bizOwner = meera?.id || fallbackOwner?.id || 1;
  const guideOwner = arjun?.id || raghav?.id || 1;
  const craftOwner = meenakshi?.id || bizOwner;

  db.prepare(`
    INSERT OR IGNORE INTO business_profiles (user_id, owner_name, business_name, category, address, location, description, license_doc_ref, verification_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved')
  `).run(
    bizOwner,
    'Meera Rathore',
    'Suryagarh Courtyard Haveli & Crafts',
    'Homestay',
    'Bapu Nagar Heritage Lane, Jaipur, Rajasthan',
    'Jaipur',
    'Heritage Rajasthani haveli stays, block-printing courtyard workshops, and regional culinary experiences across North India.',
    'RAJ-TOUR-HV-2025-4410'
  );

  db.prepare(`
    INSERT OR IGNORE INTO guide_profiles (user_id, location, languages_json, years_experience, expertise, bio, tour_price, verification_status, is_available)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', 1)
  `).run(
    guideOwner,
    'Munnar & Varanasi',
    JSON.stringify(['English', 'Hindi', 'Malayalam', 'Tamil']),
    9,
    'Spice Plantations, Sacred River Ghats & Himalayan Trail Logistics',
    'Pan-India certified regional storyteller leading sunrise heritage walks in Varanasi, Jaipur old city, and Western Ghats tea valleys.',
    2100
  );

  const insertDest = db.prepare(`
    INSERT OR IGNORE INTO destinations (name, slug, region, district, tagline, description, highlights_json, best_season, lat, lng, image_url, rating_avg, review_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const panDestinations: Array<[string, string, string, string, string, string, string[], string, number, number, string, number, number]> = [
    [
      'Jaipur', 'jaipur', 'Rajasthan', 'Jaipur',
      'Sandstone havelis, royal astronomical observatories, and block-print bazaars',
      'Experience the Pink City beyond palaces—stay in family-restored courtyard havelis, learn Sanganer hand-block printing, and walk Amber’s stepped hill ramparts.',
      ['Amber Fort', 'Hawa Mahal', 'Jantar Mantar', 'Sanganer Block Print Quarter'],
      'October – March', 26.9124, 75.7873, '/src/assets/images/dest_jaipur_haveli_1794642622578.jpg', 4.9, 210
    ],
    [
      'Udaipur', 'udaipur', 'Rajasthan', 'Udaipur',
      'Lakeside Aravalli palaces, miniature painting ateliers, and sunset ghats',
      'Known as the City of Lakes, Udaipur pairs marble lakefront architecture with centuries-old Mewar miniature painting schools and quiet rural Aravalli trails.',
      ['Lake Pichola', 'City Palace', 'Gangaur Ghat', 'Bagore Ki Haveli'],
      'October – March', 24.5854, 73.7125, '/src/assets/images/dest_jaipur_haveli_1794642622578.jpg', 4.9, 178
    ],
    [
      'Varanasi', 'varanasi', 'Uttar Pradesh', 'Varanasi',
      'Ancient Ganga ghats, dawn classical ragas, and Banarasi handloom lanes',
      'One of the world’s oldest continuously inhabited cities, inviting travellers to dawn wooden boat rides on the Ganges, silk-weaving lanes, and evening Ganga Aarti.',
      ['Dashashwamedh Ghat', 'Assi Ghat Dawn Boat', 'Sarnath Stupa', 'Banarasi Silk Lanes'],
      'October – March', 25.3176, 82.9739, '/src/assets/images/dest_varanasi_ghats_1794642623967.jpg', 4.8, 245
    ],
    [
      'Rishikesh', 'rishikesh', 'Uttarakhand', 'Dehradun',
      'Himalayan foothills, emerald Ganga rapids, and traditional ashram mornings',
      'Where the sacred Ganga emerges from the Shivalik Himalayas, Rishikesh offers riverside forest eco-stays, yoga lineages, and suspension-bridge evening ceremonies.',
      ['Laxman Jhula', 'Triveni Ghat Aarti', 'Beatles Ashram', 'Neer Garh Waterfall'],
      'September – May', 30.0869, 78.2676, '/src/assets/images/dest_varanasi_ghats_1794642623967.jpg', 4.8, 162
    ],
    [
      'Leh-Ladakh', 'leh-ladakh', 'Ladakh', 'Leh',
      'High-altitude Buddhist monasteries, turquoise glacial lakes, and apricot villages',
      'Discover trans-Himalayan Ladakhi homestays powered by solar warmth, ancient cliffside gompas, Pangong Tso horizons, and Ladakhi butter-tea hospitality.',
      ['Thiksey Monastery', 'Pangong Lake', 'Nubra Valley', 'Leh Palace'],
      'May – September', 34.1526, 77.5771, '/src/assets/images/dest_ladakh_valley_1794642625347.jpg', 4.9, 198
    ],
    [
      'Manali', 'manali', 'Himachal Pradesh', 'Kullu',
      'Deodar cedar hamlets, Kullu handloom shawls, and Beas river valleys',
      'Set in the upper Kullu Valley, Manali blends stone-and-timber Kath-Kuni village homestays with cedar temple walks, orchard trails, and high mountain passes.',
      ['Old Manali Village', 'Hadimba Devi Temple', 'Solang Valley', 'Naggar Castle'],
      'March – June & Oct – Jan', 32.2432, 77.1892, '/src/assets/images/dest_ladakh_valley_1794642625347.jpg', 4.8, 184
    ],
    [
      'Munnar', 'munnar', 'Kerala', 'Idukki',
      'Emerald terraced tea estates, misty Shola ridges, and spice gardens',
      'High in the Kannan Devan hills, Munnar welcomes travellers to estate bungalows, cardamom forest treks, artisanal tea tasting, and Nilgiri tahr habitats.',
      ['Kolukkumalai Tea Estate', 'Eravikulam Park', 'Top Station', 'Mattupetty Dam'],
      'September – May', 10.0889, 77.0595, '/src/assets/images/dest_kerala_munnar_1794642625552.jpg', 4.9, 190
    ],
    [
      'Alleppey', 'alleppey', 'Kerala', 'Alappuzha',
      'Palm-fringed backwater canals, coir villages, and Malabar home kitchens',
      'Drift quietly along Vembanad Lake and narrow Kuttanad canals in locally crafted kettuvallams, staying with farming families amidst emerald rice paddies.',
      ['Kuttanad Backwaters', 'Marari Beach', 'Coir Village Walk', 'Vembanad Sunset Canoe'],
      'November – February', 9.4981, 76.3388, '/src/assets/images/dest_kerala_munnar_1794642625552.jpg', 4.8, 152
    ],
    [
      'Goa (Heritage & South Coast)', 'goa', 'Goa', 'South Goa',
      'Indo-Portuguese courtyard homes, spice farms, and quiet Konkan coves',
      'Explore Goa’s soulful inland villages in Chandor and Fontainhas—laterite mansions, feni & cashew trails, quiet southern beaches, and Goan Saraswat cuisine.',
      ['Fontainhas Latin Quarter', 'Palolem & Agonda', 'Dudhsagar Falls', 'Chorao Bird Sanctuary'],
      'November – March', 15.2993, 74.124, '/src/assets/images/dest_gokarna_coast_1794641352387.jpg', 4.8, 224
    ],
    [
      'Darjeeling', 'darjeeling', 'West Bengal', 'Darjeeling',
      'First-flush Himalayan tea gardens, heritage toy train, and Kanchenjunga sunrises',
      'Perched above the Eastern Himalayas, Darjeeling combines single-origin tea estates, Tibetan & Nepali home kitchens, and clear dawn views of Mount Kanchenjunga.',
      ['Tiger Hill Sunrise', 'Darjeeling Himalayan Railway', 'Happy Valley Tea Estate', 'Ghoom Monastery'],
      'March – May & Oct – Dec', 27.041, 88.2663, '/src/assets/images/dest_kerala_munnar_1794642625552.jpg', 4.8, 141
    ],
    [
      'Shillong & Cherrapunji', 'shillong-cherrapunji', 'Meghalaya', 'East Khasi Hills',
      'Living root bridges, pine highlands, and Khasi village hospitality',
      'Discover India’s Abode of Clouds—hike to centuries-old Khasi bio-engineered living root bridges, swim in crystal Umngot waters, and enjoy acoustic folk music.',
      ['Nongriat Living Root Bridge', 'Dawki River', 'Laitlum Canyons', 'Mawlynnong Village'],
      'October – May', 25.5788, 91.8933, '/src/assets/images/dest_ladakh_valley_1794642625347.jpg', 4.9, 134
    ],
    [
      'Puducherry', 'puducherry', 'Puducherry', 'Puducherry',
      'Mustard-walled French Quarter villas, Tamil heritage streets, and Bay promenade',
      'Walk bougainvillea-draped White Town boulevards alongside Tamil courtyard homes, artisanal pottery studios in Auroville, and serene coastal bike paths.',
      ['White Town Promenade', 'Sri Aurobindo Ashram', 'Auroville Pottery', 'Paradise Beach'],
      'October – March', 11.9416, 79.8083, '/src/assets/images/dest_gokarna_coast_1794641352387.jpg', 4.7, 118
    ],
    [
      'Puri & Konark', 'puri-konark', 'Odisha', 'Puri',
      '13th-century Sun Temple wheels, Pattachitra artisan villages, and Chilika lagoon',
      'Step into coastal Odisha’s living craft belt—Raghurajpur Pattachitra scroll painters, Konark’s carved sandstone chariot, and Chilika’s Irrawaddy dolphins.',
      ['Konark Sun Temple', 'Raghurajpur Craft Village', 'Chilika Lake', 'Puri Heritage Walk'],
      'November – February', 19.8135, 85.8312, '/src/assets/images/dest_hampi_ruins_1794641350116.jpg', 4.8, 108
    ],
    [
      'Khajuraho', 'khajuraho', 'Madhya Pradesh', 'Chhatarpur',
      'UNESCO Chandela sandstone temples, Bundelkhand villages, and Ken River trails',
      'Admire architectural precision across Eastern and Western temple groups alongside rural Bundelkhand homestays and nearby Panna tiger & waterfall reserves.',
      ['Western Group of Temples', 'Raneh Falls Canyon', 'Panna Biosphere', 'Old Khajuraho Village'],
      'October – March', 24.8318, 79.9199, '/src/assets/images/dest_hampi_ruins_1794641350116.jpg', 4.8, 96
    ],
  ];

  for (const row of panDestinations) {
    insertDest.run(
      row[0], row[1], row[2], row[3], row[4], row[5],
      JSON.stringify(row[6]), row[7], row[8], row[9], row[10], row[11], row[12]
    );
  }

  const getDestId = (slug: string): number => {
    const d = db.prepare('SELECT id FROM destinations WHERE slug = ?').get(slug) as { id: number } | undefined;
    return d?.id || 1;
  };

  const insertListing = db.prepare(`
    INSERT INTO listings (
      owner_user_id, destination_id, listing_type, category_label, title, subtitle, description,
      location, address, lat, lng, price_per_unit, price_unit, max_guests, amenities_json,
      languages_json, images_json, contact_phone, contact_email, experience_years, is_active, is_verified, rating_avg, review_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
  `);

  const checkExists = db.prepare('SELECT id FROM listings WHERE title = ?');

  const panListings: Array<{
    owner: number;
    slug: string;
    type: 'homestay' | 'guide' | 'cultural' | 'restaurant';
    cat: string;
    title: string;
    subtitle: string;
    desc: string;
    location: string;
    address: string;
    lat: number;
    lng: number;
    price: number;
    unit: 'night' | 'day' | 'person' | 'experience';
    maxGuests: number;
    amenities: string[];
    languages: string[];
    images: string[];
    phone: string;
    email: string;
    exp: number;
    rating: number;
    reviews: number;
  }> = [
    {
      owner: bizOwner, slug: 'jaipur', type: 'homestay', cat: 'Heritage Haveli Stay',
      title: 'Suryagarh Courtyard Haveli Homestay',
      subtitle: 'Restored 19th-century sandstone courtyard rooms in Bapu Nagar, Jaipur',
      desc: 'Hand-carved jharokha balconies overlooking an inner neem courtyard. Includes homemade Rajasthani thali dinner, morning rooftop masala chai, and cycle tours of the walled city.',
      location: 'Jaipur', address: 'Bapu Nagar Heritage Lane, Jaipur, Rajasthan 302015',
      lat: 26.8851, lng: 75.8069, price: 4600, unit: 'night', maxGuests: 5,
      amenities: ['Courtyard Breakfast', 'Wi-Fi', 'Heritage Architecture', 'Air Conditioning', 'Airport Pickup'],
      languages: ['English', 'Hindi', 'Rajasthani'],
      images: ['/src/assets/images/dest_jaipur_haveli_1794642622578.jpg'],
      phone: '+91 98290 11442', email: 'meera.jaipur@example.com', exp: 0, rating: 4.9, reviews: 18,
    },
    {
      owner: bizOwner, slug: 'jaipur', type: 'cultural', cat: 'Handicraft Workshop',
      title: 'Sanganer Indigo & Wooden Block-Print Studio',
      subtitle: '3-hour natural dye & hand-carved teak block printing workshop',
      desc: 'Work beside fifth-generation Chhipa master printers using indigo, pomegranate rind, and hand-carved Sheesham blocks to print your own organic cotton scarf.',
      location: 'Jaipur', address: 'Chhipa Mohalla, Sanganer, Jaipur, Rajasthan 302029',
      lat: 26.8206, lng: 75.7885, price: 1550, unit: 'person', maxGuests: 12,
      amenities: ['Take-home Dyed Textile', 'Natural Pigments', 'Chai & Snacks', 'Artisan Direct Pay'],
      languages: ['English', 'Hindi', 'Rajasthani'],
      images: ['/src/assets/images/culture_karnataka_craft_1794641351736.jpg', '/src/assets/images/dest_jaipur_haveli_1794642622578.jpg'],
      phone: '+91 98290 11442', email: 'meera.jaipur@example.com', exp: 0, rating: 4.9, reviews: 24,
    },
    {
      owner: bizOwner, slug: 'udaipur', type: 'homestay', cat: 'Lakefront Heritage Stay',
      title: 'Pichola Ghat Heritage Family Residence',
      subtitle: 'Lake-view limestone rooms steps from Gangaur Ghat & Bagore Ki Haveli',
      desc: 'Family-hosted heritage residence overlooking Lake Pichola. Guests enjoy slow Mewari breakfasts on the terrace and evening folk storytelling.',
      location: 'Udaipur', address: 'Lal Ghat Lane, Old City, Udaipur, Rajasthan 313001',
      lat: 24.5798, lng: 73.6815, price: 4100, unit: 'night', maxGuests: 4,
      amenities: ['Lake View Terrace', 'Wi-Fi', 'Breakfast Included', 'Walking Distance to Palaces'],
      languages: ['English', 'Hindi', 'Rajasthani'],
      images: ['/src/assets/images/dest_jaipur_haveli_1794642622578.jpg'],
      phone: '+91 98290 11442', email: 'meera.jaipur@example.com', exp: 0, rating: 4.8, reviews: 14,
    },
    {
      owner: guideOwner, slug: 'varanasi', type: 'guide', cat: 'Certified Heritage Guide',
      title: 'Arjun Nair · Varanasi Dawn Ghats & Banarasi Silk Walk',
      subtitle: 'Guided sunrise Ganga boat journey, ghat architecture & handloom weaver visits',
      desc: 'Explore 84 historic ghats from Assi to Manikarnika by wooden rowboat, decode temple iconography, and step inside century-old pit-loom Banarasi brocade workshops.',
      location: 'Varanasi', address: 'Assi Ghat Cultural Pavilion, Varanasi, Uttar Pradesh 221005',
      lat: 25.2889, lng: 83.0067, price: 2100, unit: 'day', maxGuests: 8,
      amenities: ['Rowboat Included', 'Weaver Courtyard Access', 'Custom Pace', 'Dawn Photography'],
      languages: ['English', 'Hindi', 'Malayalam'],
      images: ['/src/assets/images/dest_varanasi_ghats_1794642623967.jpg', '/src/assets/images/guide_heritage_portrait_1794641352421.jpg'],
      phone: '+91 98470 55331', email: 'arjun.kerala@example.com', exp: 9, rating: 4.9, reviews: 31,
    },
    {
      owner: bizOwner, slug: 'varanasi', type: 'restaurant', cat: 'Traditional Heritage Dining',
      title: 'Kashi Ganga Courtyard Banarasi Kitchen',
      subtitle: 'Sattvic Banarasi thali, seasonal kachori & clay-kulhad malaiyyo tasting',
      desc: 'Seated heritage dining room near Dashashwamedh serving heirloom Kashi recipes without onion or garlic, alongside seasonal saffron-cardamom desserts.',
      location: 'Varanasi', address: 'Godowlia Heritage Chowk, Varanasi, Uttar Pradesh 221001',
      lat: 25.3081, lng: 83.0085, price: 750, unit: 'person', maxGuests: 16,
      amenities: ['100% Vegetarian', 'Sattvic Recipes', 'Heritage Courtyard', 'Tea Tasting'],
      languages: ['English', 'Hindi'],
      images: ['/src/assets/images/dest_varanasi_ghats_1794642623967.jpg'],
      phone: '+91 98290 11442', email: 'meera.jaipur@example.com', exp: 0, rating: 4.8, reviews: 19,
    },
    {
      owner: bizOwner, slug: 'rishikesh', type: 'homestay', cat: 'Himalayan Eco Retreat',
      title: 'Tapovan Sal Forest & Ganga Eco-Lodge',
      subtitle: 'Quiet bamboo-stone cabins minutes from Triveni Ghat & mountain trails',
      desc: 'Sustainable Himalayan foothills stay featuring organic Garhwali meals, morning pranayama veranda sessions, and guided forest waterfall walks.',
      location: 'Rishikesh', address: 'Upper Tapovan Ridge, Rishikesh, Uttarakhand 249192',
      lat: 30.1306, lng: 78.3204, price: 3200, unit: 'night', maxGuests: 4,
      amenities: ['Yoga Deck', 'Wi-Fi', 'Organic Meals', 'Forest Trail Access'],
      languages: ['English', 'Hindi'],
      images: ['/src/assets/images/hero_coorg_hills_1794641349443.jpg'],
      phone: '+91 98290 11442', email: 'meera.jaipur@example.com', exp: 0, rating: 4.8, reviews: 15,
    },
    {
      owner: bizOwner, slug: 'leh-ladakh', type: 'homestay', cat: 'Mountain Village Homestay',
      title: 'Stok Village Mud-Brick Ladakhi Homestay',
      subtitle: 'Solar-heated traditional Ladakhi home facing Stok Kangri & Indus Valley',
      desc: 'Live with a local Ladakhi family in Stok village. Savour fresh thukpa, apricot jam, and butter tea while supporting community mountain conservation.',
      location: 'Leh-Ladakh', address: 'Stok Heritage Hamlet, Leh, Ladakh 194101',
      lat: 34.0672, lng: 77.5478, price: 2950, unit: 'night', maxGuests: 4,
      amenities: ['Solar Hot Water', 'Organic Apricot Orchard', 'Traditional Kitchen', 'Mountain Views'],
      languages: ['English', 'Hindi', 'Ladakhi'],
      images: ['/src/assets/images/dest_ladakh_valley_1794642625347.jpg'],
      phone: '+91 98290 11442', email: 'meera.jaipur@example.com', exp: 0, rating: 4.9, reviews: 22,
    },
    {
      owner: guideOwner, slug: 'leh-ladakh', type: 'guide', cat: 'High-Altitude Cultural Guide',
      title: 'Tenzin & Arjun · Ladakh Monastery & Village Immersion',
      subtitle: 'Monastery heritage, Indus petroglyphs & acclimatized valley treks',
      desc: 'Thoughtfully paced 1-day cultural and acclimatization expedition linking Thiksey morning chants, Hemis museum treasures, and Ladakhi pottery villages.',
      location: 'Leh-Ladakh', address: 'Main Bazaar Heritage Desk, Leh, Ladakh 194101',
      lat: 34.1642, lng: 77.5848, price: 2600, unit: 'day', maxGuests: 6,
      amenities: ['Altitude First-Aid Kit', 'Monastery Pass Info', 'Small Group', 'Village Lunch'],
      languages: ['English', 'Hindi', 'Ladakhi'],
      images: ['/src/assets/images/dest_ladakh_valley_1794642625347.jpg', '/src/assets/images/guide_heritage_portrait_1794641352421.jpg'],
      phone: '+91 98470 55331', email: 'arjun.kerala@example.com', exp: 9, rating: 4.9, reviews: 16,
    },
    {
      owner: bizOwner, slug: 'munnar', type: 'homestay', cat: 'Tea Estate Homestay',
      title: 'Devikulam Misty Tea Bungalow & Cardamom Stay',
      subtitle: '1964 planters cottage tucked amidst Devikulam tea hills & Shola woods',
      desc: 'Panoramic veranda views across rolling tea terraces, crackling evening fireplace, guided sunrise tea-plucking walks, and authentic Kerala sadya.',
      location: 'Munnar', address: 'Devikulam Estate Road, Munnar, Kerala 685613',
      lat: 10.0566, lng: 77.1059, price: 4400, unit: 'night', maxGuests: 6,
      amenities: ['Estate Breakfast', 'Wi-Fi', 'Fireplace Lounge', 'Tea Walk Included', 'Free Parking'],
      languages: ['English', 'Malayalam', 'Tamil', 'Hindi'],
      images: ['/src/assets/images/dest_kerala_munnar_1794642625552.jpg'],
      phone: '+91 98470 55331', email: 'arjun.kerala@example.com', exp: 0, rating: 4.9, reviews: 27,
    },
    {
      owner: guideOwner, slug: 'alleppey', type: 'cultural', cat: 'Village Tourism & Backwaters',
      title: 'Kuttanad Sunrise Village Canoe & Malabar Cooking Trail',
      subtitle: 'Narrow-canal shikara cruise, toddy-palm weaving & family kitchen lunch',
      desc: 'Leave crowded motorboats behind—glide down village canals by silent wooden canoe, meet coir spinners, and cook Malabar fish curry or avial with local hosts.',
      location: 'Alleppey', address: 'Kainakary Village Jetty, Alappuzha, Kerala 688501',
      lat: 9.4618, lng: 76.3821, price: 1650, unit: 'person', maxGuests: 8,
      amenities: ['Silent Canoe Ride', 'Family Kitchen Lunch', 'Coir Artisan Visit', 'Life Jackets Provided'],
      languages: ['English', 'Malayalam', 'Hindi'],
      images: ['/src/assets/images/dest_kerala_munnar_1794642625552.jpg'],
      phone: '+91 98470 55331', email: 'arjun.kerala@example.com', exp: 9, rating: 4.9, reviews: 21,
    },
    {
      owner: craftOwner, slug: 'goa', type: 'cultural', cat: 'Heritage Walk & Village Cuisine',
      title: 'Fontainhas Latin Quarter & Goan Spice Heritage Walk',
      subtitle: 'Architectural trail through Panaji’s pastel lanes & family-baked poi tasting',
      desc: 'Walk cobblestone lanes lined with azulejos tiles, visit an 80-year-old wood-fired Goan bakery, and conclude at a heritage tavern courtyard.',
      location: 'Goa', address: '31st January Road, Fontainhas, Panaji, Goa 403001',
      lat: 15.4959, lng: 73.8305, price: 1350, unit: 'person', maxGuests: 12,
      amenities: ['Bakery Tasting', 'Heritage Notes', 'Small Group', 'Morning / Sunset Batches'],
      languages: ['English', 'Konkani', 'Hindi', 'Marathi'],
      images: ['/src/assets/images/dest_gokarna_coast_1794641352387.jpg'],
      phone: '+91 94490 22334', email: 'meenakshi.craft@example.com', exp: 0, rating: 4.8, reviews: 19,
    },
    {
      owner: bizOwner, slug: 'manali', type: 'homestay', cat: 'Himalayan Wooden Homestay',
      title: 'Vashisht Deodar & Apple Orchard Heritage Stay',
      subtitle: 'Traditional Kath-Kuni timber-and-stone rooms above Old Manali orchards',
      desc: 'Warm deodar-panelled bedrooms, homegrown heirloom apple cider, and peaceful trail access toward Jogini Falls and Solang alpine meadows.',
      location: 'Manali', address: 'Orchard Lane, Old Manali, Himachal Pradesh 175131',
      lat: 32.2569, lng: 77.1753, price: 3600, unit: 'night', maxGuests: 4,
      amenities: ['Orchard Terrace', 'Wi-Fi', 'Heated Rooms', 'Himachali Breakfast'],
      languages: ['English', 'Hindi', 'Pahari'],
      images: ['/src/assets/images/dest_ladakh_valley_1794642625347.jpg'],
      phone: '+91 98290 11442', email: 'meera.jaipur@example.com', exp: 0, rating: 4.8, reviews: 13,
    },
    {
      owner: craftOwner, slug: 'puri-konark', type: 'cultural', cat: 'Village Tourism & Folk Art',
      title: 'Raghurajpur Pattachitra Painters & Odissi Music Immersion',
      subtitle: 'Spend a creative day inside Odisha’s UNESCO-listed heritage crafts village',
      desc: 'Watch tamarind-paste cloth preparation, grind stone pigments with national award-winning Pattachitra families, and witness Gotipua courtyard dance.',
      location: 'Puri', address: 'Raghurajpur Heritage Village, Puri, Odisha 752012',
      lat: 19.8789, lng: 85.8266, price: 1400, unit: 'person', maxGuests: 10,
      amenities: ['Hands-on Palm-Leaf Etching', 'Village Lunch', 'Artisan Cooperative Direct'],
      languages: ['English', 'Odia', 'Hindi'],
      images: ['/src/assets/images/culture_karnataka_craft_1794641351736.jpg'],
      phone: '+91 94490 22334', email: 'meenakshi.craft@example.com', exp: 0, rating: 4.9, reviews: 12,
    },
    {
      owner: guideOwner, slug: 'shillong-cherrapunji', type: 'guide', cat: 'Eco-Trail & Village Guide',
      title: 'Khasi Hills Living Root Bridges & Waterfall Trek Guide',
      subtitle: 'Community-led Nongriat & Laitlum canyon hikes with Khasi storytelling',
      desc: 'Safe, informative guided treks through Meghalaya’s subtropical canyons, bamboo bridges, and cleanest Khasi villages with local lunch stops.',
      location: 'Shillong', address: 'Sohra Trailhead, Cherrapunji, Meghalaya 793108',
      lat: 25.2702, lng: 91.7323, price: 1950, unit: 'day', maxGuests: 8,
      amenities: ['Community Permit Help', 'First-Aid Certified', 'Eco Trail', 'Custom Pace'],
      languages: ['English', 'Hindi', 'Khasi'],
      images: ['/src/assets/images/dest_kerala_munnar_1794642625552.jpg'],
      phone: '+91 98470 55331', email: 'arjun.kerala@example.com', exp: 9, rating: 4.9, reviews: 17,
    },
  ];

  for (const item of panListings) {
    if (!checkExists.get(item.title)) {
      insertListing.run(
        item.owner,
        getDestId(item.slug),
        item.type,
        item.cat,
        item.title,
        item.subtitle,
        item.desc,
        item.location,
        item.address,
        item.lat,
        item.lng,
        item.price,
        item.unit,
        item.maxGuests,
        JSON.stringify(item.amenities),
        JSON.stringify(item.languages),
        JSON.stringify(item.images),
        item.phone,
        item.email,
        item.exp,
        item.rating,
        item.reviews
      );
    }
  }
}

