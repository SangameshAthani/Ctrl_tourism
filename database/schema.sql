-- Smart Local Tourism Business Portal - Relational SQL Schema
-- Compatible with MySQL 8+ and SQLite 3 (normalized entities, foreign keys, indexes)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('tourist', 'business', 'guide', 'admin') NOT NULL DEFAULT 'tourist',
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  email_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tourist_profiles (
  user_id INTEGER PRIMARY KEY,
  preferred_language VARCHAR(10) NOT NULL DEFAULT 'en',
  preferred_budget VARCHAR(30) NOT NULL DEFAULT 'midrange',
  interests_json JSON,
  city VARCHAR(100),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS business_profiles (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  user_id INTEGER NOT NULL UNIQUE,
  owner_name VARCHAR(150) NOT NULL,
  business_name VARCHAR(180) NOT NULL,
  category VARCHAR(80) NOT NULL,
  address TEXT NOT NULL,
  location VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  license_doc_ref VARCHAR(120) NOT NULL,
  verification_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS guide_profiles (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  user_id INTEGER NOT NULL UNIQUE,
  location VARCHAR(100) NOT NULL,
  languages_json JSON NOT NULL,
  years_experience INTEGER NOT NULL DEFAULT 1,
  expertise TEXT NOT NULL,
  bio TEXT NOT NULL,
  tour_price DECIMAL(10, 2) NOT NULL,
  verification_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS destinations (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  region VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  tagline VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  highlights_json JSON,
  best_season VARCHAR(80) NOT NULL,
  lat DECIMAL(9, 6) NOT NULL,
  lng DECIMAL(9, 6) NOT NULL,
  image_url TEXT NOT NULL,
  rating_avg DECIMAL(3, 2) NOT NULL DEFAULT 4.80,
  review_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  owner_user_id INTEGER NOT NULL,
  destination_id INTEGER NOT NULL,
  listing_type ENUM('homestay', 'guide', 'cultural', 'restaurant') NOT NULL,
  category_label VARCHAR(100) NOT NULL,
  title VARCHAR(180) NOT NULL,
  subtitle VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  location VARCHAR(100) NOT NULL,
  address TEXT NOT NULL,
  lat DECIMAL(9, 6) NOT NULL,
  lng DECIMAL(9, 6) NOT NULL,
  price_per_unit DECIMAL(10, 2) NOT NULL,
  price_unit ENUM('night', 'day', 'person', 'experience') NOT NULL,
  max_guests INTEGER NOT NULL DEFAULT 4,
  amenities_json JSON,
  languages_json JSON,
  images_json JSON,
  contact_phone VARCHAR(30) NOT NULL,
  contact_email VARCHAR(180) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  rating_avg DECIMAL(3, 2) NOT NULL DEFAULT 4.70,
  review_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS availability_blocks (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  listing_id INTEGER NOT NULL,
  blocked_date DATE NOT NULL,
  reason VARCHAR(150),
  UNIQUE KEY uq_listing_date (listing_id, blocked_date),
  FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  booking_code VARCHAR(40) NOT NULL UNIQUE,
  tourist_id INTEGER NOT NULL,
  listing_id INTEGER NOT NULL,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests_count INTEGER NOT NULL DEFAULT 2,
  guest_name VARCHAR(150) NOT NULL,
  guest_email VARCHAR(180) NOT NULL,
  guest_phone VARCHAR(30) NOT NULL,
  special_requests TEXT,
  unit_price DECIMAL(10, 2) NOT NULL,
  units_count INTEGER NOT NULL,
  tax_amount DECIMAL(10, 2) NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  status ENUM('pending_payment', 'pending_approval', 'confirmed', 'completed', 'cancelled', 'rejected') NOT NULL DEFAULT 'pending_payment',
  payment_status ENUM('unpaid', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'unpaid',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tourist_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  booking_id INTEGER NOT NULL,
  gateway VARCHAR(40) NOT NULL DEFAULT 'razorpay_test',
  razorpay_order_id VARCHAR(100) NOT NULL,
  razorpay_payment_id VARCHAR(100),
  razorpay_signature VARCHAR(255),
  amount DECIMAL(10, 2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  method VARCHAR(40) DEFAULT 'card',
  status ENUM('created', 'captured', 'failed', 'refunded') NOT NULL DEFAULT 'created',
  refund_status ENUM('none', 'initiated', 'processed') NOT NULL DEFAULT 'none',
  receipt_number VARCHAR(80),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  listing_id INTEGER NOT NULL,
  booking_id INTEGER NOT NULL UNIQUE,
  tourist_id INTEGER NOT NULL,
  rating TINYINT NOT NULL,
  title VARCHAR(180) NOT NULL,
  comment TEXT NOT NULL,
  photo_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  FOREIGN KEY (tourist_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS favorites (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  user_id INTEGER NOT NULL,
  listing_id INTEGER,
  destination_id INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  user_id INTEGER NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(40) NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  link VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  user_id INTEGER NOT NULL,
  booking_id INTEGER,
  subject VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  status ENUM('open', 'in_review', 'resolved') NOT NULL DEFAULT 'open',
  admin_notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS travel_itineraries (
  id INTEGER PRIMARY KEY AUTO_INCREMENT,
  user_id INTEGER,
  destination_name VARCHAR(150) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  budget_inr DECIMAL(10, 2) NOT NULL,
  travelers_count INTEGER NOT NULL DEFAULT 2,
  interests_json JSON NOT NULL,
  itinerary_json JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);
