export type UserRole = 'tourist' | 'business' | 'guide' | 'admin';

export interface User {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  emailVerified?: boolean;
}

export interface Destination {
  id: number;
  name: string;
  slug: string;
  region: string;
  district: string;
  tagline: string;
  description: string;
  highlights: string[];
  best_season: string;
  lat: number;
  lng: number;
  image_url: string;
  rating_avg: number;
  review_count: number;
  listingsCount?: number;
}

export type ListingType = 'homestay' | 'guide' | 'cultural' | 'restaurant';

export interface Listing {
  id: number;
  owner_user_id: number;
  destination_id: number;
  destination_name?: string;
  destination_slug?: string;
  owner_name?: string;
  owner_avatar?: string;
  listing_type: ListingType;
  category_label: string;
  title: string;
  subtitle: string;
  description: string;
  location: string;
  address: string;
  lat: number;
  lng: number;
  price_per_unit: number;
  price_unit: 'night' | 'day' | 'person' | 'experience';
  max_guests: number;
  amenities: string[];
  languages: string[];
  images: string[];
  contact_phone: string;
  contact_email: string;
  experience_years?: number;
  is_active: number;
  is_verified: number;
  rating_avg: number;
  review_count: number;
  blockedDates?: Array<{ blocked_date: string; reason: string }>;
  bookedRanges?: Array<{ check_in: string; check_out: string }>;
  reviews?: Review[];
  eligibleBookingId?: number | null;
  isFavorite?: boolean;
  distance_km?: number;
}

export interface Review {
  id: number;
  listing_id: number;
  booking_id: number;
  tourist_id: number;
  reviewer_name: string;
  reviewer_avatar?: string;
  listing_title?: string;
  rating: number;
  title: string;
  comment: string;
  photo_url?: string;
  created_at: string;
}

export interface Booking {
  id: number;
  booking_code: string;
  tourist_id: number;
  listing_id: number;
  listing_title: string;
  listing_type: ListingType;
  location: string;
  images: string[];
  price_unit: string;
  check_in: string;
  check_out: string;
  guests_count: number;
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  special_requests?: string;
  unit_price: number;
  units_count: number;
  tax_amount: number;
  total_amount: number;
  status: 'pending_payment' | 'pending_approval' | 'confirmed' | 'completed' | 'cancelled' | 'rejected';
  payment_status: 'unpaid' | 'paid' | 'failed' | 'refunded';
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  receipt_number?: string;
  refund_status?: string;
  payment_method?: string;
  hasReviewed?: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  is_read: number;
  link: string;
  created_at: string;
}

export interface IndiaPlaceSuggestion {
  name: string;
  displayName: string;
  state: string;
  district: string;
  lat: number;
  lng: number;
  source: 'portal' | 'india_directory' | 'live_osm';
}

export interface RealWorldPlace {
  id: string;
  name: string;
  category: string;
  location: string;
  lat: number;
  lng: number;
  distance_km?: number;
  description: string;
  image_url?: string;
  external_url?: string;
  source: 'wikipedia_live' | 'openstreetmap_live';
}

export type NearbyCategoryKey =
  | 'all'
  | 'attraction'
  | 'waterfall'
  | 'fort_monument'
  | 'temple_heritage'
  | 'lake_viewpoint'
  | 'nature_park'
  | 'adventure'
  | 'museum'
  | 'cultural'
  | 'restaurant'
  | 'homestay_hotel'
  | 'tour_guide';

export interface NearbyTourismPlace {
  id: string;
  name: string;
  categoryKey: Exclude<NearbyCategoryKey, 'all'>;
  categoryLabel: string;
  location: string;
  lat: number;
  lng: number;
  distance_km: number;
  road_distance_km?: number;
  travel_time_min?: number;
  rating_avg?: number;
  review_count?: number;
  opening_hours?: string;
  price_text?: string;
  description: string;
  image_url?: string;
  portal_link?: string;
  external_url?: string;
  unesco_or_asi?: string;
  data_origin: 'portal_verified' | 'wikipedia_live' | 'openstreetmap_live' | 'directory_reference';
  recommendation_score: number;
  is_extended_popular?: boolean;
}

export interface NearbyItinerarySlot {
  period: 'Morning' | 'Afternoon' | 'Evening';
  placeName: string;
  categoryLabel: string;
  distanceKm?: number;
  notes: string;
  lat?: number;
  lng?: number;
  portalLink?: string;
  externalUrl?: string;
}

export interface NearbyItineraryDay {
  dayNumber: number;
  title: string;
  slots: NearbyItinerarySlot[];
}


