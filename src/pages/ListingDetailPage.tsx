import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Calendar, CheckCircle2, Heart, Mail, MapPin, Phone, Star, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import type { Listing } from '../types';
import { useAuth } from '../context/AuthContext';
import { ResilientImage } from '../components/ResilientImage';
import { TourismMap } from '../components/TourismMap';
import { RazorpayCheckoutModal } from '../components/RazorpayCheckoutModal';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';

export function ListingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  // Booking form state
  const [checkIn, setCheckIn] = useState('2026-12-10');
  const [checkOut, setCheckOut] = useState('2026-12-12');
  const [guestsCount, setGuestsCount] = useState(2);
  const [guestName, setGuestName] = useState(user?.fullName || '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [specialRequests, setSpecialRequests] = useState('');

  const [availability, setAvailability] = useState<{
    available: boolean;
    reason?: string;
    unitsCount?: number;
    subtotal?: number;
    taxAmount?: number;
    totalAmount?: number;
  } | null>(null);
  const [bookingError, setBookingError] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);

  const [checkoutData, setCheckoutData] = useState<{
    bookingId: number;
    bookingCode: string;
    totalAmount: number;
  } | null>(null);

  // Review state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewPhoto, setReviewPhoto] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  const fetchListing = useCallback(async () => {
    try {
      const { data } = await api.get(`/listings/${id}`);
      setListing(data);
      if (data.price_unit !== 'night') {
        setCheckOut(checkIn);
      }
    } catch {
      setListing(null);
    } finally {
      setLoading(false);
    }
  }, [id, checkIn]);

  useEffect(() => {
    setLoading(true);
    fetchListing();
  }, [id]);

  useRealtimeEvents(['availability_changed', 'booking_changed', 'review_changed', 'listing_changed'], () => {
    fetchListing();
  });

  useEffect(() => {
    if (user) {
      setGuestName((prev) => prev || user.fullName);
      setGuestEmail((prev) => prev || user.email);
      setGuestPhone((prev) => prev || user.phone);
    }
  }, [user]);

  useEffect(() => {
    if (!listing || !checkIn || !checkOut) return;
    api
      .post('/bookings/check-availability', {
        listingId: listing.id,
        checkIn,
        checkOut: listing.price_unit === 'night' ? checkOut : checkIn,
        guestsCount,
      })
      .then((res) => setAvailability(res.data))
      .catch(() => setAvailability(null));
  }, [listing, checkIn, checkOut, guestsCount]);

  const handleToggleFavorite = async () => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (!listing) return;
    const { data } = await api.post('/favorites/toggle', { listingId: listing.id });
    setListing({ ...listing, isFavorite: Boolean(data?.saved) });
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    if (!listing) return;
    setBookingError('');
    setSubmittingBooking(true);

    try {
      const { data } = await api.post('/bookings', {
        listingId: listing.id,
        checkIn,
        checkOut: listing.price_unit === 'night' ? checkOut : checkIn,
        guestsCount,
        guestName,
        guestEmail,
        guestPhone,
        specialRequests,
      });

      setCheckoutData({
        bookingId: data.id,
        bookingCode: data.bookingCode,
        totalAmount: data.totalAmount,
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to reserve selected dates.';
      setBookingError(msg);
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing?.eligibleBookingId) return;
    setReviewMsg('');
    try {
      const { data } = await api.post('/reviews', {
        listingId: listing.id,
        bookingId: listing.eligibleBookingId,
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
        photoUrl: reviewPhoto,
      });
      setReviewMsg(data.message);
      setReviewTitle('');
      setReviewComment('');
      setReviewPhoto('');
      await fetchListing();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Review failed.';
      setReviewMsg(msg);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-96 bg-stone-200/70 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-editorial text-2xl font-semibold text-stone-900">Service listing not found</h1>
        <Link to="/explore" className="text-sm font-semibold text-[#134E3A] underline">
          Browse Explore Directory
        </Link>
      </div>
    );
  }

  const images = listing.images?.length ? listing.images : ['/src/assets/images/homestay_malnad_estate_1794641350783.jpg'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Breadcrumb & Favorite */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs sm:text-sm text-stone-500">
          <Link to="/explore" className="hover:text-stone-900">
            Explore
          </Link>{' '}
          / <span>{listing.location}</span> / <span className="text-stone-900 font-medium">{listing.title}</span>
        </div>

        <button
          type="button"
          onClick={handleToggleFavorite}
          className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
            listing.isFavorite
              ? 'border-[#134E3A] bg-[#F1F7F4] text-[#134E3A]'
              : 'border-stone-300 text-stone-700 hover:bg-stone-50'
          }`}
        >
          <Heart className={`w-4 h-4 ${listing.isFavorite ? 'fill-[#134E3A] text-[#134E3A]' : ''}`} />
          {listing.isFavorite ? 'Saved' : 'Save to Favorites'}
        </button>
      </div>

      {/* Contiguous Main Split: Left Gallery + Details / Right Booking Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-3">
            <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-stone-200 bg-stone-100">
              <ResilientImage src={images[activeImageIdx]} alt={listing.title} fallbackLabel={listing.title} />
            </div>
            {images.length > 1 && (
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => setActiveImageIdx(i)}
                    className={`w-24 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                      activeImageIdx === i ? 'border-[#134E3A]' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ResilientImage src={img} alt={`${listing.title} view ${i + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
              <span>{listing.category_label}</span>
              <span>·</span>
              <span>
                {listing.location}
                {listing.destination_name && listing.destination_name !== listing.location
                  ? `, ${listing.destination_name}`
                  : ', India'}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-stone-900 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                {Number(listing.rating_avg).toFixed(1)} ({listing.review_count} reviews)
              </span>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-stone-900">{listing.title}</h1>
            <p className="text-base text-stone-600">{listing.subtitle}</p>
            <p className="text-sm sm:text-base text-stone-700 leading-relaxed pt-2">{listing.description}</p>
          </div>

          {/* Amenities & Languages */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-y border-stone-200">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 mb-3">Included Amenities & Highlights</h3>
              <ul className="space-y-2 text-sm text-stone-700">
                {(listing.amenities || []).map((am) => (
                  <li key={am} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#134E3A] shrink-0" />
                    <span>{am}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-stone-900 mb-2">Languages & Capacity</h3>
                <p className="text-sm text-stone-700">Spoken: {(listing.languages || ['English', 'Kannada']).join(', ')}</p>
                <p className="text-sm text-stone-700 mt-1 tabular-nums">Maximum guests: {listing.max_guests}</p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-stone-900 mb-2">Direct Provider Contact</h3>
                <p className="flex items-center gap-2 text-sm text-stone-700">
                  <Phone className="w-4 h-4 text-[#134E3A]" />
                  <span className="tabular-nums">{listing.contact_phone}</span>
                </p>
                <p className="flex items-center gap-2 text-sm text-stone-700 mt-1">
                  <Mail className="w-4 h-4 text-[#134E3A]" />
                  <span>{listing.contact_email}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Availability Calendar Overview */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-stone-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#134E3A]" />
              Availability & Blocked Dates
            </h3>
            {(!listing.bookedRanges || listing.bookedRanges.length === 0) &&
            (!listing.blockedDates || listing.blockedDates.length === 0) ? (
              <p className="text-sm text-stone-600">All upcoming dates are currently open for booking.</p>
            ) : (
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-2 text-xs text-stone-700">
                {listing.bookedRanges?.map((r, i) => (
                  <p key={i} className="tabular-nums">
                    Reserved: <span className="font-mono font-medium">{r.check_in}</span> to{' '}
                    <span className="font-mono font-medium">{r.check_out}</span>
                  </p>
                ))}
                {listing.blockedDates?.map((b) => (
                  <p key={b.blocked_date} className="tabular-nums">
                    Blocked: <span className="font-mono font-medium">{b.blocked_date}</span> ({b.reason})
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Location Map */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-stone-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#134E3A]" />
                Location Map
              </h3>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${listing.lat},${listing.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[#1D5B79] hover:underline"
              >
                Open Directions in Google Maps
              </a>
            </div>
            <p className="text-xs text-stone-600">{listing.address}</p>
            <TourismMap
              center={{ lat: listing.lat, lng: listing.lng }}
              zoom={12}
              heightClass="h-[320px]"
              markers={[
                {
                  id: listing.id,
                  title: listing.title,
                  location: listing.location,
                  category: listing.category_label,
                  lat: listing.lat,
                  lng: listing.lng,
                  priceText: `₹${Number(listing.price_per_unit).toLocaleString('en-IN')} / ${listing.price_unit}`,
                },
              ]}
            />
          </div>

          {/* Reviews Section */}
          <div className="space-y-6 pt-4 border-t border-stone-200">
            <h3 className="font-editorial text-2xl font-semibold text-stone-900">
              Verified Guest Reviews ({listing.reviews?.length || 0})
            </h3>

            {listing.eligibleBookingId ? (
              <form onSubmit={handleSubmitReview} className="bg-[#F1F7F4] border border-emerald-200 rounded-xl p-5 space-y-4">
                <p className="text-sm font-semibold text-[#134E3A]">
                  You completed a booking here — share your verified experience
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Star Rating</label>
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg"
                    >
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>
                          {r} Stars
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Headline</label>
                    <input
                      type="text"
                      required
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Memorable hospitality & estate views"
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Your Review</label>
                  <textarea
                    rows={3}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share highlights of the stay, guide, or cultural workshop…"
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Experience Photo URL (optional)</label>
                  <input
                    type="text"
                    value={reviewPhoto}
                    onChange={(e) => setReviewPhoto(e.target.value)}
                    placeholder="/src/assets/images/homestay_malnad_estate_1794641350783.jpg"
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg"
                  />
                </div>
                {reviewMsg && <p className="text-xs font-medium text-[#134E3A]">{reviewMsg}</p>}
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#134E3A] text-white text-xs font-semibold rounded-lg hover:bg-[#0F3D2E]"
                >
                  Publish Verified Review
                </button>
              </form>
            ) : (
              <p className="text-xs text-stone-500">
                Only travellers with a completed booking for this service can submit a verified review.
              </p>
            )}

            <div className="space-y-4">
              {(!listing.reviews || listing.reviews.length === 0) ? (
                <p className="text-sm text-stone-600">No reviews published yet.</p>
              ) : (
                listing.reviews.map((rev) => (
                  <div key={rev.id} className="bg-white border border-stone-200 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{rev.reviewer_name}</p>
                        <p className="text-xs text-stone-500 tabular-nums">{rev.created_at.slice(0, 10)}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-900 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-stone-900">{rev.title}</h4>
                    <p className="text-sm text-stone-600 leading-relaxed">{rev.comment}</p>
                    {rev.photo_url && (
                      <div className="w-40 h-28 rounded-lg overflow-hidden border border-stone-200 mt-2">
                        <ResilientImage src={rev.photo_url} alt={rev.title} />
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Contiguous Booking Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-stone-200 rounded-2xl p-6 space-y-5 shadow-xs">
          <div className="flex items-baseline justify-between border-b border-stone-200 pb-4">
            <div>
              <span className="text-2xl font-bold text-stone-900 tabular-nums">
                ₹{Number(listing.price_per_unit).toLocaleString('en-IN')}
              </span>
              <span className="text-sm text-stone-500"> / {listing.price_unit}</span>
            </div>
            <span className="text-xs text-stone-500 tabular-nums">Max {listing.max_guests} guests</span>
          </div>

          <form onSubmit={handleConfirmBooking} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {listing.price_unit === 'night' ? 'Check-in' : 'Service Date'}
                </label>
                <input
                  type="date"
                  required
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                />
              </div>
              {listing.price_unit === 'night' ? (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Check-out</label>
                  <input
                    type="date"
                    required
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Guests</label>
                  <input
                    type="number"
                    min={1}
                    max={listing.max_guests}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                  />
                </div>
              )}
            </div>

            {listing.price_unit === 'night' && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Number of Guests</label>
                <input
                  type="number"
                  min={1}
                  max={listing.max_guests}
                  value={guestsCount}
                  onChange={(e) => setGuestsCount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                />
              </div>
            )}

            {/* Availability Status */}
            {availability && (
              <div
                className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
                  availability.available
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border border-red-200 text-red-900'
                }`}
              >
                {availability.available ? (
                  <CheckCircle2 className="w-4 h-4 text-[#134E3A] shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                )}
                <span>
                  {availability.available
                    ? `Available for ${availability.unitsCount} ${listing.price_unit}(s). Ready to reserve.`
                    : availability.reason}
                </span>
              </div>
            )}

            <div className="space-y-3 pt-2 border-t border-stone-100">
              <p className="text-xs font-semibold text-stone-700">Primary Guest Details</p>
              <input
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  required
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <input
                  type="tel"
                  required
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="Phone Number"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
              <textarea
                rows={2}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Dietary preferences, arrival time, or accessibility notes (optional)"
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
              />
            </div>

            {/* Pricing Breakdown */}
            {availability?.available && (
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between text-stone-600 tabular-nums">
                  <span>
                    ₹{Number(listing.price_per_unit).toLocaleString('en-IN')} × {availability.unitsCount}{' '}
                    {listing.price_unit}(s)
                  </span>
                  <span>₹{availability.subtotal?.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-stone-600 tabular-nums">
                  <span>GST & Tourism Fee (12%)</span>
                  <span>₹{availability.taxAmount?.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between font-bold text-stone-900 pt-2 border-t border-stone-200 tabular-nums">
                  <span>Total Payable</span>
                  <span>₹{availability.totalAmount?.toLocaleString('en-IN')}</span>
                </div>
              </div>
            )}

            {bookingError && <p className="text-xs text-red-700 font-medium">{bookingError}</p>}

            <button
              type="submit"
              disabled={submittingBooking || (availability !== null && !availability.available)}
              className="w-full py-3 px-5 bg-[#134E3A] hover:bg-[#0F3D2E] disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {user
                ? submittingBooking
                  ? 'Reserving Dates…'
                  : 'Confirm Booking & Pay Online'
                : 'Sign In to Complete Booking'}
            </button>
          </form>
        </aside>
      </div>

      {checkoutData && (
        <RazorpayCheckoutModal
          bookingId={checkoutData.bookingId}
          bookingCode={checkoutData.bookingCode}
          listingTitle={listing.title}
          amountInr={checkoutData.totalAmount}
          guestName={guestName}
          guestEmail={guestEmail}
          onClose={() => {
            setCheckoutData(null);
            fetchListing();
          }}
          onSuccess={() => {
            fetchListing();
          }}
        />
      )}
    </div>
  );
}
