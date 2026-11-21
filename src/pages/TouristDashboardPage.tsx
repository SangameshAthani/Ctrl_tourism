import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Compass,
  CreditCard,
  Heart,
  LogOut,
  Printer,
  RefreshCw,
  Star,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Booking, Destination, Listing, NotificationItem } from '../types';
import { RazorpayCheckoutModal } from '../components/RazorpayCheckoutModal';
import { IndiaPlaceInput } from '../components/IndiaPlaceInput';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';

interface SavedItineraryRecord {
  id: number;
  destination_name: string;
  start_date: string;
  end_date: string;
  budget_inr: number;
  travelers_count: number;
  plan: {
    summary?: string;
    totalEstimatedCostInr?: number;
    days?: Array<{
      day: number;
      title: string;
      morning: string;
      afternoon: string;
      evening: string;
      staySuggestion: string;
      estimatedCostInr: number;
    }>;
  };
}

type BookingFilter = 'all' | 'upcoming' | 'pending_payment' | 'completed' | 'cancelled';

export function TouristDashboardPage() {
  const { user, logout, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'bookings' | 'favorites' | 'itineraries' | 'notifications' | 'profile'>('bookings');
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>('all');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [favListings, setFavListings] = useState<Listing[]>([]);
  const [favDestinations, setFavDestinations] = useState<Destination[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [itineraries, setItineraries] = useState<SavedItineraryRecord[]>([]);
  const [expandedItineraryId, setExpandedItineraryId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const [payBooking, setPayBooking] = useState<Booking | null>(null);
  const [receiptModal, setReceiptModal] = useState<Record<string, unknown> | null>(null);

  // Profile form
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState('Bengaluru');
  const [preferredBudget, setPreferredBudget] = useState('midrange');
  const [profileMsg, setProfileMsg] = useState('');

  // Complaint form
  const [compSubject, setCompSubject] = useState('');
  const [compDesc, setCompDesc] = useState('');
  const [compMsg, setCompMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const results = await Promise.allSettled([
        api.get('/bookings'),
        api.get('/favorites'),
        api.get('/notifications'),
        api.get('/ai/itineraries'),
        api.get('/users/profile'),
      ]);

      const [bRes, fRes, nRes, iRes, pRes] = results;
      let failedCount = 0;

      if (bRes.status === 'fulfilled') setBookings(bRes.value.data || []);
      else failedCount += 1;

      if (fRes.status === 'fulfilled') {
        setFavListings(fRes.value.data?.listings || []);
        setFavDestinations(fRes.value.data?.destinations || []);
      } else failedCount += 1;

      if (nRes.status === 'fulfilled') setNotifications(nRes.value.data || []);
      else failedCount += 1;

      if (iRes.status === 'fulfilled') setItineraries(iRes.value.data || []);
      else failedCount += 1;

      if (pRes.status === 'fulfilled') {
        if (pRes.value.data?.user) {
          setFullName(pRes.value.data.user.fullName || '');
          setPhone(pRes.value.data.user.phone || '');
        }
        if (pRes.value.data?.profile) {
          setCity(pRes.value.data.profile.city || 'Bengaluru');
          setPreferredBudget(pRes.value.data.profile.preferred_budget || 'midrange');
        }
      } else failedCount += 1;

      if (failedCount === results.length) {
        setLoadError('Unable to reach the server right now. Please retry.');
      } else if (failedCount > 0) {
        setLoadError('Some dashboard sections could not refresh cleanly. Click retry to sync.');
      }
    } catch {
      setLoadError('Unexpected error while loading your travel dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    loadData();
  }, [user, navigate, loadData]);

  useRealtimeEvents(['booking_changed', 'payment_verified', 'verification_changed'], () => {
    loadData();
  });

  const handleCancelBooking = async (bookingId: number) => {
    setActionMsg('');
    try {
      await api.patch(`/bookings/${bookingId}/status`, { status: 'cancelled' });
      setActionMsg('Booking cancelled and availability released.');
      await loadData();
    } catch {
      setActionMsg('Could not cancel booking right now.');
    }
  };

  const handleViewReceipt = async (bookingId: number) => {
    try {
      const { data } = await api.get(`/payments/${bookingId}/receipt`);
      setReceiptModal(data);
    } catch {
      setActionMsg('Receipt is unavailable for this booking.');
    }
  };

  const handleRemoveFavListing = async (listingId: number) => {
    try {
      await api.post('/favorites/toggle', { listingId });
      await loadData();
    } catch {
      // ignore
    }
  };

  const handleRemoveFavDestination = async (destinationId: number) => {
    try {
      await api.post('/favorites/toggle', { destinationId });
      await loadData();
    } catch {
      // ignore
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      await api.put('/users/profile', { fullName, phone, city, preferredBudget });
      await refreshProfile();
      setProfileMsg('Profile preferences updated.');
    } catch {
      setProfileMsg('Failed to update profile.');
    }
  };

  const handleComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompMsg('');
    try {
      const { data } = await api.post('/complaints', { subject: compSubject, description: compDesc });
      setCompMsg(data.message);
      setCompSubject('');
      setCompDesc('');
    } catch {
      setCompMsg('Could not submit request. Please try again.');
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/all/read');
      await loadData();
    } catch {
      // ignore
    }
  };

  const upcomingCount = bookings.filter((b) => b.status === 'confirmed' || b.status === 'pending_approval').length;
  const completedCount = bookings.filter((b) => b.status === 'completed').length;
  const unreadNotifs = notifications.filter((n) => !n.is_read).length;

  const filteredBookings = bookings.filter((b) => {
    if (bookingFilter === 'all') return true;
    if (bookingFilter === 'upcoming') return b.status === 'confirmed' || b.status === 'pending_approval';
    if (bookingFilter === 'pending_payment') return b.status === 'pending_payment' || (b.payment_status !== 'paid' && b.status !== 'cancelled');
    if (bookingFilter === 'completed') return b.status === 'completed';
    if (bookingFilter === 'cancelled') return b.status === 'cancelled' || b.status === 'rejected';
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-medium text-[#134E3A]">Tourist Dashboard · Pan-India Travel</p>
          <h1 className="font-editorial text-3xl font-semibold text-stone-900 mt-1">
            Welcome back, {user?.fullName}
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            {user?.email} · {user?.phone} · Home city: {city}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/planner"
            className="px-4 py-2 text-xs font-semibold border border-stone-300 text-stone-800 rounded-lg hover:bg-stone-50 whitespace-nowrap"
          >
            AI Trip Planner
          </Link>
          <Link
            to="/explore"
            className="px-4 py-2 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E] whitespace-nowrap"
          >
            Book New Experience
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-stone-300 text-stone-700 rounded-lg hover:bg-stone-50 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Bookings', value: bookings.length },
          { label: 'Upcoming Trips', value: upcomingCount },
          { label: 'Completed Stays', value: completedCount },
          { label: 'Saved Favorites', value: favListings.length + favDestinations.length },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-stone-200 rounded-xl p-5">
            <p className="text-xs text-stone-500">{kpi.label}</p>
            <p className="text-2xl font-bold text-stone-900 mt-1 tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {loadError}
          </span>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 rounded-lg font-semibold hover:bg-amber-100"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {actionMsg && (
        <div className="bg-[#F1F7F4] border border-emerald-200 rounded-xl px-4 py-3 text-xs font-medium text-[#134E3A]">
          {actionMsg}
        </div>
      )}

      {/* Navigation Tabs — Always Interactive */}
      <div className="flex items-center gap-2 border-b border-stone-200 pb-3 overflow-x-auto" role="tablist">
        {[
          { id: 'bookings', label: `Booking History (${bookings.length})` },
          { id: 'favorites', label: `Saved Favorites (${favListings.length + favDestinations.length})` },
          { id: 'itineraries', label: `Saved Itineraries (${itineraries.length})` },
          { id: 'notifications', label: `Notifications & Support (${unreadNotifs})` },
          { id: 'profile', label: 'Profile Details' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id ? 'bg-[#134E3A] text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && bookings.length === 0 && notifications.length === 0 && itineraries.length === 0 ? (
        <div className="h-48 bg-stone-200/60 rounded-xl animate-pulse" />
      ) : (
        <>
          {tab === 'bookings' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'All Bookings' },
                    { id: 'upcoming', label: 'Upcoming' },
                    { id: 'pending_payment', label: 'Pending Payment' },
                    { id: 'completed', label: 'Completed' },
                    { id: 'cancelled', label: 'Cancelled' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setBookingFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      bookingFilter === f.id
                        ? 'border-[#134E3A] bg-[#F1F7F4] text-[#134E3A]'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredBookings.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-3">
                  <p className="text-base font-semibold text-stone-900">
                    {bookings.length === 0 ? 'No bookings yet' : 'No bookings match this status filter'}
                  </p>
                  <Link to="/explore" className="text-sm font-semibold text-[#134E3A] underline inline-block">
                    Explore homestays, tour guides & workshops across India
                  </Link>
                </div>
              ) : (
                filteredBookings.map((b) => (
                  <div
                    key={b.id}
                    className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                        <span className="font-mono font-semibold text-stone-900">{b.booking_code}</span>
                        <span>·</span>
                        <span>{b.location}</span>
                        <span>·</span>
                        <span className="capitalize font-semibold text-stone-800">
                          Status: {b.status.replace('_', ' ')}
                        </span>
                        <span>·</span>
                        <span className="capitalize">
                          Payment: {b.payment_status}
                          {b.refund_status && b.refund_status !== 'none' ? ` (Refund ${b.refund_status})` : ''}
                        </span>
                      </div>

                      <Link
                        to={`/listings/${b.listing_id}`}
                        className="text-lg font-semibold text-stone-900 hover:text-[#134E3A] block"
                      >
                        {b.listing_title}
                      </Link>

                      <p className="text-xs sm:text-sm text-stone-600 flex items-center gap-2 tabular-nums">
                        <Calendar className="w-4 h-4 text-stone-400" />
                        <span>
                          {b.check_in} to {b.check_out} · {b.guests_count} guest(s)
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                      <div className="sm:text-right mr-2">
                        <p className="text-xs text-stone-500">Total Amount</p>
                        <p className="text-base font-bold text-stone-900 tabular-nums">
                          ₹{Number(b.total_amount).toLocaleString('en-IN')}
                        </p>
                      </div>

                      {b.payment_status !== 'paid' && b.status !== 'cancelled' && b.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => setPayBooking(b)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E]"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Pay Now
                        </button>
                      )}

                      {b.payment_status === 'paid' && (
                        <button
                          type="button"
                          onClick={() => handleViewReceipt(b.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-stone-300 text-stone-800 rounded-lg hover:bg-stone-50"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Receipt
                        </button>
                      )}

                      {b.status === 'completed' && !b.hasReviewed && (
                        <Link
                          to={`/listings/${b.listing_id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-50 border border-amber-300 text-amber-900 rounded-lg hover:bg-amber-100"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Write Review
                        </Link>
                      )}

                      {(b.status === 'pending_payment' || b.status === 'pending_approval' || b.status === 'confirmed') && (
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(b.id)}
                          className="px-3.5 py-2 text-xs font-semibold border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'favorites' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold text-stone-900 mb-3">Saved Destinations</h2>
                {favDestinations.length === 0 ? (
                  <p className="text-sm text-stone-500">
                    No favorite destinations saved yet.{' '}
                    <Link to="/explore?type=destination" className="text-[#134E3A] font-semibold underline">
                      Browse destinations across India
                    </Link>
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {favDestinations.map((d) => (
                      <div
                        key={d.id}
                        className="bg-white border border-stone-200 rounded-xl p-4 flex items-start justify-between gap-3 hover:border-[#134E3A] transition-colors"
                      >
                        <Link to={`/destinations/${d.slug}`} className="min-w-0 flex-1">
                          <p className="text-xs text-stone-500">{d.region}</p>
                          <p className="text-base font-semibold text-stone-900 truncate">{d.name}</p>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleRemoveFavDestination(d.id)}
                          title="Remove from favorites"
                          className="p-1 text-stone-400 hover:text-red-700"
                        >
                          <Heart className="w-4 h-4 fill-[#134E3A] text-[#134E3A]" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h2 className="text-lg font-semibold text-stone-900 mb-3">Saved Stays, Guides & Experiences</h2>
                {favListings.length === 0 ? (
                  <p className="text-sm text-stone-500">No favorite listings saved yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {favListings.map((l) => (
                      <div
                        key={l.id}
                        className="bg-white border border-stone-200 rounded-xl p-4 hover:border-[#134E3A] transition-colors flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs text-stone-500">
                            <span>{l.location}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFavListing(l.id)}
                              title="Remove from favorites"
                              className="p-0.5"
                            >
                              <Heart className="w-4 h-4 fill-[#134E3A] text-[#134E3A]" />
                            </button>
                          </div>
                          <Link to={`/listings/${l.id}`} className="text-base font-semibold text-stone-900 mt-1 block hover:text-[#134E3A]">
                            {l.title}
                          </Link>
                        </div>
                        <p className="text-xs font-semibold text-[#134E3A] mt-3 tabular-nums">
                          ₹{l.price_per_unit.toLocaleString('en-IN')} / {l.price_unit}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'itineraries' && (
            <div className="space-y-4">
              {itineraries.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-xl p-8 text-center space-y-3">
                  <p className="text-sm text-stone-600">No generated itineraries saved yet.</p>
                  <Link to="/planner" className="text-sm font-semibold text-[#134E3A] underline inline-block">
                    Create a Smart Travel Plan anywhere in India
                  </Link>
                </div>
              ) : (
                itineraries.map((it) => {
                  const isExpanded = expandedItineraryId === it.id;
                  const days = it.plan?.days || [];
                  return (
                    <div key={it.id} className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-lg font-semibold text-stone-900">{it.destination_name}</h3>
                          <p className="text-xs font-mono text-stone-500 tabular-nums mt-0.5">
                            {it.start_date} – {it.end_date} · {it.travelers_count} traveler(s) · Budget ₹
                            {Number(it.budget_inr).toLocaleString('en-IN')}
                            {it.plan?.totalEstimatedCostInr
                              ? ` · Est. ₹${Number(it.plan.totalEstimatedCostInr).toLocaleString('en-IN')}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {days.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedItineraryId(isExpanded ? null : it.id)}
                              className="px-3 py-1.5 text-xs font-semibold border border-stone-300 text-stone-800 rounded-lg hover:bg-stone-50"
                            >
                              {isExpanded ? 'Hide Day Plan' : `View ${days.length} Days`}
                            </button>
                          )}
                          <Link
                            to={`/planner?destination=${encodeURIComponent(it.destination_name)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E]"
                          >
                            <Compass className="w-3.5 h-3.5" />
                            Open in Planner
                          </Link>
                        </div>
                      </div>

                      {it.plan?.summary && <p className="text-sm text-stone-600 leading-relaxed">{it.plan.summary}</p>}

                      {isExpanded && days.length > 0 && (
                        <div className="pt-3 border-t border-stone-100 grid grid-cols-1 md:grid-cols-2 gap-3">
                          {days.map((d) => (
                            <div key={d.day} className="p-3.5 bg-stone-50 border border-stone-200 rounded-lg space-y-1.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-[#134E3A]">
                                  Day {d.day}: {d.title}
                                </span>
                                <span className="font-mono font-semibold text-stone-700 tabular-nums">
                                  ₹{Number(d.estimatedCostInr).toLocaleString('en-IN')}
                                </span>
                              </div>
                              <p className="text-stone-700">
                                <strong>Morning:</strong> {d.morning}
                              </p>
                              <p className="text-stone-700">
                                <strong>Afternoon:</strong> {d.afternoon}
                              </p>
                              <p className="text-stone-700">
                                <strong>Evening:</strong> {d.evening}
                              </p>
                              <p className="text-stone-500">Stay: {d.staySuggestion}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#134E3A]" />
                    Alerts & Booking Updates
                  </h2>
                  {unreadNotifs > 0 && (
                    <button type="button" onClick={markAllRead} className="text-xs font-semibold text-[#134E3A] underline">
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="text-sm text-stone-500">You have no notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`border rounded-xl p-4 space-y-1 ${
                        n.is_read ? 'bg-white border-stone-200' : 'bg-[#F1F7F4] border-emerald-200'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-stone-500">
                        <span className="font-semibold text-stone-900">{n.title}</span>
                        <span className="tabular-nums">{n.created_at.slice(0, 10)}</span>
                      </div>
                      <p className="text-sm text-stone-700">{n.message}</p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleComplaint}
                className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-5 space-y-4 self-start"
              >
                <h2 className="text-base font-semibold text-stone-900">Report an Issue or Support Query</h2>
                <input
                  type="text"
                  required
                  value={compSubject}
                  onChange={(e) => setCompSubject(e.target.value)}
                  placeholder="Subject (e.g. Booking schedule query)"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <textarea
                  rows={3}
                  required
                  value={compDesc}
                  onChange={(e) => setCompDesc(e.target.value)}
                  placeholder="Describe how our pan-India concierge team can help…"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                {compMsg && <p className="text-xs font-medium text-[#134E3A]">{compMsg}</p>}
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#134E3A] text-white text-xs font-semibold rounded-lg hover:bg-[#0F3D2E]"
                >
                  Submit Support Request
                </button>
              </form>
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="max-w-xl bg-white border border-stone-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-stone-900">Account & Travel Preferences</h2>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Home City (Anywhere in India)</label>
                  <IndiaPlaceInput
                    value={city}
                    onChange={setCity}
                    placeholder="e.g. Jaipur, Bengaluru, Delhi…"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Preferred Budget Tier</label>
                  <select
                    value={preferredBudget}
                    onChange={(e) => setPreferredBudget(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    <option value="budget">Budget Friendly</option>
                    <option value="midrange">Mid-range Comfort</option>
                    <option value="luxury">Heritage Luxury</option>
                  </select>
                </div>
              </div>
              {profileMsg && (
                <p className="text-xs text-[#134E3A] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {profileMsg}
                </p>
              )}
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#134E3A] text-white text-xs font-semibold rounded-lg hover:bg-[#0F3D2E]"
              >
                Save Profile
              </button>
            </form>
          )}
        </>
      )}

      {payBooking && (
        <RazorpayCheckoutModal
          bookingId={payBooking.id}
          bookingCode={payBooking.booking_code}
          listingTitle={payBooking.listing_title}
          amountInr={payBooking.total_amount}
          guestName={payBooking.guest_name}
          guestEmail={payBooking.guest_email}
          onClose={() => {
            setPayBooking(null);
            loadData();
          }}
          onSuccess={() => loadData()}
        />
      )}

      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-stone-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <p className="text-xs font-semibold text-[#134E3A]">Official Booking Receipt</p>
                <h3 className="text-lg font-bold text-stone-900 font-mono">
                  {String(receiptModal.receipt_number || receiptModal.booking_code)}
                </h3>
              </div>
              <button type="button" onClick={() => setReceiptModal(null)} className="p-1 text-stone-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs space-y-2 text-stone-700">
              <p className="font-semibold text-sm text-stone-900">{String(receiptModal.listing_title)}</p>
              <p>{String(receiptModal.address || receiptModal.location)}</p>
              <div className="border-t border-stone-100 pt-2 space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span>Guest</span>
                  <span className="font-medium">{String(receiptModal.guest_name)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Dates</span>
                  <span className="font-mono">
                    {String(receiptModal.check_in)} to {String(receiptModal.check_out)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Razorpay Payment ID</span>
                  <span className="font-mono">{String(receiptModal.razorpay_payment_id || 'Captured')}</span>
                </div>
                <div className="flex justify-between font-bold text-stone-900 pt-2 border-t border-stone-200">
                  <span>Total Paid (incl. GST)</span>
                  <span>₹{Number(receiptModal.total_amount).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2.5 bg-[#134E3A] text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
