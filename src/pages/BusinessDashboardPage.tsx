import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarOff,
  CheckCircle2,
  Crosshair,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Destination, Listing } from '../types';
import { IndiaPlaceInput } from '../components/IndiaPlaceInput';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';

type BookingStatusFilter = 'all' | 'pending' | 'confirmed' | 'completed';

export function BusinessDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'listings' | 'bookings' | 'revenue' | 'profile'>('listings');
  const [bookingFilter, setBookingFilter] = useState<BookingStatusFilter>('all');
  const [data, setData] = useState<{
    profile: Record<string, unknown> | null;
    stats: {
      totalListings: number;
      totalBookings: number;
      pendingBookings: number;
      confirmedBookings: number;
      completedBookings: number;
      totalEarnings: number;
      avgRating: number;
    };
    monthlyRevenue: Array<{ month: string; revenue: number }>;
    listings: Listing[];
    bookings: Array<Record<string, unknown>>;
    payments: Array<Record<string, unknown>>;
  } | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Add listing form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newDestId, setNewDestId] = useState<string>('1');
  const [customDestination, setCustomDestination] = useState('');
  const [customRegion, setCustomRegion] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newLat, setNewLat] = useState('');
  const [newLng, setNewLng] = useState('');
  const [newType, setNewType] = useState<'homestay' | 'guide' | 'cultural' | 'restaurant'>(
    user?.role === 'guide' ? 'guide' : 'homestay'
  );
  const [newPrice, setNewPrice] = useState(3200);
  const [newMaxGuests, setNewMaxGuests] = useState(4);
  const [newAmenities, setNewAmenities] = useState('Breakfast Included, Wi-Fi, Guided Local Walk');
  const [newImages, setNewImages] = useState('/src/assets/images/homestay_malnad_estate_1794641350783.jpg');
  const [newDescription, setNewDescription] = useState('');
  const [formMsg, setFormMsg] = useState('');

  // Edit listing state
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editPrice, setEditPrice] = useState(0);
  const [editMaxGuests, setEditMaxGuests] = useState(2);
  const [editAmenities, setEditAmenities] = useState('');
  const [editLanguages, setEditLanguages] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editActive, setEditActive] = useState(true);

  // Block date state
  const [blockDates, setBlockDates] = useState<Record<number, string>>({});

  // Profile update state
  const [profDesc, setProfDesc] = useState('');
  const [profLoc, setProfLoc] = useState('');
  const [profMsg, setProfMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const results = await Promise.allSettled([api.get('/business/dashboard'), api.get('/destinations')]);
      const [dashRes, destRes] = results;

      if (dashRes.status === 'fulfilled') {
        const dash = dashRes.value.data;
        setData(dash);
        if (dash?.profile) {
          setProfDesc(String(dash.profile.description || dash.profile.bio || ''));
          setProfLoc(String(dash.profile.location || ''));
          setNewLocation((prev) => prev || String(dash.profile.location || ''));
        }
      } else {
        setLoadError('Could not load partner dashboard metrics. Click retry to refresh.');
      }

      if (destRes.status === 'fulfilled') {
        const dests = destRes.value.data || [];
        setDestinations(dests);
        if (dests[0]) {
          setNewDestId((prev) => prev || String(dests[0].id));
        }
      }
    } catch {
      setLoadError('Network error loading partner workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || !['business', 'guide', 'admin'].includes(user.role)) {
      navigate('/auth');
      return;
    }
    loadDashboard();
  }, [user, navigate, loadDashboard]);

  useRealtimeEvents(
    ['booking_changed', 'listing_changed', 'availability_changed', 'payment_verified', 'verification_changed'],
    () => {
      loadDashboard();
    }
  );

  const handleUseMyGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setNewLat(pos.coords.latitude.toFixed(5));
      setNewLng(pos.coords.longitude.toFixed(5));
    });
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg('');
    try {
      const isCustom = newDestId === 'custom';
      const dest = !isCustom ? destinations.find((d) => String(d.id) === newDestId) : undefined;
      const { data: res } = await api.post('/listings', {
        destinationId: isCustom ? 'custom' : Number(newDestId),
        customDestination: isCustom ? customDestination.trim() : undefined,
        customRegion: isCustom ? customRegion.trim() : undefined,
        listingType: newType,
        title: newTitle,
        subtitle: newSubtitle,
        description: newDescription,
        location: newLocation.trim() || (isCustom ? customDestination.trim() : dest?.name.split(' ')[0] || 'Jaipur'),
        address: newAddress.trim() || undefined,
        lat: newLat ? Number(newLat) : undefined,
        lng: newLng ? Number(newLng) : undefined,
        pricePerUnit: Number(newPrice),
        priceUnit: newType === 'homestay' ? 'night' : newType === 'guide' ? 'day' : 'person',
        maxGuests: Number(newMaxGuests),
        amenities: newAmenities.split(',').map((s) => s.trim()).filter(Boolean),
        images: newImages.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setFormMsg(res.message);
      setNewTitle('');
      setNewSubtitle('');
      setNewDescription('');
      setCustomDestination('');
      setCustomRegion('');
      setNewAddress('');
      setShowAddForm(false);
      await loadDashboard();
    } catch {
      setFormMsg('Could not publish listing. Please verify fields and retry.');
    }
  };

  const startEditing = (l: Listing) => {
    setEditingListing(l);
    setEditTitle(l.title);
    setEditSubtitle(l.subtitle || '');
    setEditLocation(l.location);
    setEditPrice(Number(l.price_per_unit));
    setEditMaxGuests(Number(l.max_guests || 4));
    setEditAmenities((l.amenities || []).join(', '));
    setEditLanguages((l.languages || ['English', 'Hindi']).join(', '));
    setEditDescription(l.description || '');
    setEditActive(l.is_active !== 0);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingListing) return;
    setFormMsg('');
    try {
      await api.put(`/listings/${editingListing.id}`, {
        title: editTitle.trim(),
        subtitle: editSubtitle.trim(),
        location: editLocation.trim(),
        pricePerUnit: Number(editPrice),
        maxGuests: Number(editMaxGuests),
        amenities: editAmenities.split(',').map((s) => s.trim()).filter(Boolean),
        languages: editLanguages.split(',').map((s) => s.trim()).filter(Boolean),
        description: editDescription.trim(),
        isActive: editActive,
      });
      setFormMsg(`Updated listing “${editTitle}”.`);
      setEditingListing(null);
      await loadDashboard();
    } catch {
      setFormMsg('Could not update listing.');
    }
  };

  const handleDeleteListing = async (id: number) => {
    try {
      await api.delete(`/listings/${id}`);
      setFormMsg('Listing removed.');
      await loadDashboard();
    } catch {
      setFormMsg('Failed to remove listing.');
    }
  };

  const handleBlockDate = async (listingId: number) => {
    const dt = blockDates[listingId];
    if (!dt) return;
    await api.post(`/listings/${listingId}/availability`, { blockedDate: dt, reason: 'Owner maintenance block' });
    await loadDashboard();
  };

  const handleUnblockDate = async (listingId: number, dateStr: string) => {
    await api.delete(`/listings/${listingId}/availability/${dateStr}`);
    await loadDashboard();
  };

  const handleBookingAction = async (bookingId: number, status: 'confirmed' | 'completed' | 'rejected') => {
    await api.patch(`/bookings/${bookingId}/status`, { status });
    await loadDashboard();
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfMsg('');
    try {
      await api.put('/business/profile', {
        location: profLoc,
        description: profDesc,
        bio: profDesc,
      });
      setProfMsg('Partner profile updated.');
      await loadDashboard();
    } catch {
      setProfMsg('Failed to save profile.');
    }
  };

  const verificationStatus = String(data?.profile?.verification_status || 'approved');
  const filteredBookings = (data?.bookings || []).filter((b) => {
    if (bookingFilter === 'all') return true;
    if (bookingFilter === 'pending') return b.status === 'pending_approval' || b.status === 'pending_payment';
    return b.status === bookingFilter;
  });

  const maxMonthlyRevenue = Math.max(
    1,
    ...(data?.monthlyRevenue || []).map((m) => Number(m.revenue) || 0)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-medium text-[#134E3A]">
            {user?.role === 'guide' ? 'Tour Guide Workspace · All India' : 'Local Business Partner Workspace · All India'}
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-stone-900 mt-1">
            {String(data?.profile?.business_name || user?.fullName)}
          </h1>
          <p className="text-xs text-stone-600 mt-1 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#134E3A]" />
            Verification status:{' '}
            <span className="font-semibold capitalize text-stone-900">{verificationStatus}</span>
            {data?.profile?.license_doc_ref ? ` · Doc Ref: ${String(data.profile.license_doc_ref)}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingListing(null);
              setShowAddForm(!showAddForm);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add New Listing
          </button>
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

      {/* KPI Strip */}
      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {[
            { label: 'Listings', val: data.stats.totalListings },
            { label: 'Bookings', val: data.stats.totalBookings },
            { label: 'Pending', val: data.stats.pendingBookings },
            { label: 'Confirmed', val: data.stats.confirmedBookings },
            { label: 'Completed', val: data.stats.completedBookings },
            { label: 'Total Earnings', val: `₹${Number(data.stats.totalEarnings).toLocaleString('en-IN')}` },
            { label: 'Avg Rating', val: `${data.stats.avgRating} ★` },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-stone-200 rounded-xl p-4">
              <p className="text-xs text-stone-500">{k.label}</p>
              <p className="text-lg font-bold text-stone-900 mt-1 tabular-nums">{k.val}</p>
            </div>
          ))}
        </div>
      )}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {loadError}
          </span>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 rounded-lg font-semibold hover:bg-amber-100"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {formMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-[#134E3A]">
          {formMsg}
        </div>
      )}

      {/* Add Listing Form */}
      {showAddForm && (
        <form onSubmit={handleCreateListing} className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-stone-900">Publish New Tourism Service (Anywhere in India)</h2>
            <button type="button" onClick={() => setShowAddForm(false)} className="text-stone-400 hover:text-stone-700">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Destination Hub</label>
              <select
                value={newDestId}
                onChange={(e) => setNewDestId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg bg-white"
              >
                {destinations.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.name} ({d.district})
                  </option>
                ))}
                <option value="custom">+ Custom City / Town Anywhere in India</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Service Type</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as typeof newType)}
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="homestay">Homestay</option>
                <option value="guide">Tour Guide Service</option>
                <option value="cultural">Cultural Workshop / Experience</option>
                <option value="restaurant">Local Heritage Restaurant</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Price (₹ INR)</label>
              <input
                type="number"
                min={200}
                required
                value={newPrice}
                onChange={(e) => setNewPrice(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          {newDestId === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F3F6F4] p-3.5 rounded-xl border border-stone-200">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Custom Destination Name</label>
                <IndiaPlaceInput
                  value={customDestination}
                  onChange={setCustomDestination}
                  required
                  placeholder="e.g. Udaipur, Shimla, Gangtok, Pondicherry…"
                  onSelectPlace={(p) => {
                    if (!newLocation) setNewLocation(p.name);
                    if (p.state && !customRegion) setCustomRegion(p.state);
                    setNewLat(String(p.lat));
                    setNewLng(String(p.lng));
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">State / Region (optional)</label>
                <input
                  type="text"
                  value={customRegion}
                  onChange={(e) => setCustomRegion(e.target.value)}
                  placeholder="e.g. Rajasthan, Himachal Pradesh…"
                  className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg bg-white"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">City / Town Location</label>
              <IndiaPlaceInput
                value={newLocation}
                onChange={setNewLocation}
                required
                placeholder="e.g. Jaipur, Munnar, Manali…"
                onSelectPlace={(p) => {
                  setNewLat(String(p.lat));
                  setNewLng(String(p.lng));
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Street Address</label>
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Landmark, road, district"
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Latitude (auto or manual)</label>
              <input
                type="number"
                step="any"
                value={newLat}
                onChange={(e) => setNewLat(e.target.value)}
                placeholder="e.g. 26.9124"
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-stone-700 mb-1">Longitude (auto or manual)</label>
                <input
                  type="number"
                  step="any"
                  value={newLng}
                  onChange={(e) => setNewLng(e.target.value)}
                  placeholder="e.g. 75.7873"
                  className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={handleUseMyGps}
                title="Fill GPS coordinates"
                className="px-3 py-2.5 text-xs font-semibold border border-stone-300 text-[#134E3A] rounded-lg hover:bg-stone-50 shrink-0"
              >
                <Crosshair className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Listing Title"
              className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="Short 1-line summary"
              className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="number"
              min={1}
              value={newMaxGuests}
              onChange={(e) => setNewMaxGuests(Number(e.target.value))}
              placeholder="Max Guests"
              className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg tabular-nums"
            />
            <input
              type="text"
              value={newAmenities}
              onChange={(e) => setNewAmenities(e.target.value)}
              placeholder="Amenities (comma-separated)"
              className="sm:col-span-2 w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg"
            />
          </div>

          <input
            type="text"
            value={newImages}
            onChange={(e) => setNewImages(e.target.value)}
            placeholder="Comma-separated image URLs"
            className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg"
          />

          <textarea
            rows={3}
            required
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Full service description, heritage story, and house notes…"
            className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg"
          />

          <div className="flex items-center gap-3">
            <button type="submit" className="px-5 py-2.5 bg-[#134E3A] text-white text-xs font-semibold rounded-lg hover:bg-[#0F3D2E]">
              Publish Listing
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2.5 border border-stone-300 text-xs font-semibold rounded-lg"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Edit Listing Panel */}
      {editingListing && (
        <form onSubmit={handleSaveEdit} className="bg-[#F3F6F4] border border-stone-300 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-stone-900">Edit Listing · {editingListing.title}</h2>
            <button type="button" onClick={() => setEditingListing(null)} className="text-stone-500 hover:text-stone-900">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Listing Title</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Subtitle</label>
              <input
                type="text"
                required
                value={editSubtitle}
                onChange={(e) => setEditSubtitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Location</label>
              <IndiaPlaceInput value={editLocation} onChange={setEditLocation} required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Price (₹ INR)</label>
              <input
                type="number"
                min={200}
                required
                value={editPrice}
                onChange={(e) => setEditPrice(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Max Guests</label>
              <input
                type="number"
                min={1}
                required
                value={editMaxGuests}
                onChange={(e) => setEditMaxGuests(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg bg-white tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Amenities (comma-separated)</label>
              <input
                type="text"
                value={editAmenities}
                onChange={(e) => setEditAmenities(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Languages Spoken (comma-separated)</label>
              <input
                type="text"
                value={editLanguages}
                onChange={(e) => setEditLanguages(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Description</label>
            <textarea
              rows={3}
              required
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={editActive}
              onChange={(e) => setEditActive(e.target.checked)}
              className="rounded border-stone-300 text-[#134E3A] focus:ring-[#134E3A]"
            />
            Active & Visible to Tourists
          </label>

          <div className="flex items-center gap-3">
            <button type="submit" className="px-5 py-2.5 bg-[#134E3A] text-white text-xs font-semibold rounded-lg hover:bg-[#0F3D2E]">
              Save Listing Changes
            </button>
            <button
              type="button"
              onClick={() => setEditingListing(null)}
              className="px-4 py-2.5 bg-white border border-stone-300 text-xs font-semibold rounded-lg"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Tabs — Always Mounted & Interactive */}
      <div className="flex items-center gap-2 border-b border-stone-200 pb-3 overflow-x-auto" role="tablist">
        {[
          { id: 'listings', label: `Manage Listings & Calendar (${data?.listings.length || 0})` },
          { id: 'bookings', label: `Incoming Bookings (${data?.bookings.length || 0})` },
          { id: 'revenue', label: 'Revenue & Transactions' },
          { id: 'profile', label: 'Business / Guide Profile' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id ? 'bg-[#134E3A] text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="h-48 bg-stone-200/60 rounded-xl animate-pulse" />
      ) : !data ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-stone-600">
          Partner data could not be loaded. Click Retry above to try again.
        </div>
      ) : (
        <>
          {tab === 'listings' && (
            <div className="space-y-4">
              {data.listings.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-xl p-8 text-center space-y-3">
                  <p className="text-sm text-stone-600">You have not published any listings yet.</p>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="px-4 py-2 text-xs font-semibold bg-[#134E3A] text-white rounded-lg"
                  >
                    Create Your First Listing
                  </button>
                </div>
              ) : (
                data.listings.map((l) => (
                  <div key={l.id} className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs text-stone-500">
                          {l.location} · {l.category_label} · {l.is_verified ? 'Verified Live' : 'Pending Verification'}
                          {l.is_active === 0 ? ' · Paused' : ''}
                        </p>
                        <h3 className="text-lg font-semibold text-stone-900">{l.title}</h3>
                        <p className="text-sm font-semibold text-[#134E3A] tabular-nums mt-0.5">
                          ₹{Number(l.price_per_unit).toLocaleString('en-IN')} / {l.price_unit}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 self-start">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAddForm(false);
                            startEditing(l);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-300 text-stone-800 rounded-lg hover:bg-stone-50"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteListing(l.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Calendar Date Blocker */}
                    <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center gap-3">
                      <span className="text-xs font-semibold text-stone-700 flex items-center gap-1.5">
                        <CalendarOff className="w-4 h-4 text-stone-500" />
                        Block Unavailable Date:
                      </span>
                      <input
                        type="date"
                        value={blockDates[l.id] || ''}
                        onChange={(e) => setBlockDates({ ...blockDates, [l.id]: e.target.value })}
                        className="px-2.5 py-1.5 text-xs border border-stone-300 rounded-lg tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => handleBlockDate(l.id)}
                        className="px-3 py-1.5 text-xs font-semibold bg-stone-900 text-white rounded-lg"
                      >
                        Block Date
                      </button>
                      {l.blockedDates && l.blockedDates.length > 0 && (
                        <div className="flex flex-wrap gap-2 text-xs">
                          {l.blockedDates.map((bd) => (
                            <button
                              key={bd.blocked_date}
                              type="button"
                              onClick={() => handleUnblockDate(l.id, bd.blocked_date)}
                              className="px-2 py-1 bg-stone-100 border border-stone-200 rounded text-stone-700 hover:bg-red-50 hover:text-red-700 tabular-nums"
                              title="Click to unblock"
                            >
                              {bd.blocked_date} ×
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'bookings' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'All Requests' },
                    { id: 'pending', label: 'Pending Action' },
                    { id: 'confirmed', label: 'Confirmed' },
                    { id: 'completed', label: 'Completed' },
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
                <p className="text-sm text-stone-600 bg-white border border-stone-200 rounded-xl p-6">
                  No booking requests match the current filter.
                </p>
              ) : (
                filteredBookings.map((b) => (
                  <div
                    key={String(b.id)}
                    className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-stone-500 font-mono">
                        {String(b.booking_code)} · Status:{' '}
                        <strong className="capitalize">{String(b.status).replace('_', ' ')}</strong> · Payment:{' '}
                        <strong className="capitalize">{String(b.payment_status)}</strong>
                      </p>
                      <h3 className="text-base font-semibold text-stone-900">{String(b.listing_title)}</h3>
                      <p className="text-xs sm:text-sm text-stone-600 tabular-nums">
                        Guest: {String(b.guest_name)} ({String(b.guest_phone)}) · {String(b.check_in)} to{' '}
                        {String(b.check_out)} · {String(b.guests_count)} guests
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-stone-900 mr-2 tabular-nums">
                        ₹{Number(b.total_amount).toLocaleString('en-IN')}
                      </span>
                      {(b.status === 'pending_approval' || b.status === 'pending_payment') && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleBookingAction(Number(b.id), 'confirmed')}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#134E3A] text-white rounded-lg"
                          >
                            Accept & Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBookingAction(Number(b.id), 'rejected')}
                            className="px-3 py-1.5 text-xs font-semibold border border-red-200 text-red-700 rounded-lg"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {b.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => handleBookingAction(Number(b.id), 'completed')}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#1D5B79] text-white rounded-lg"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'revenue' && (
            <div className="space-y-6">
              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
                <h3 className="text-base font-semibold text-stone-900">Monthly Revenue Summary</h3>
                {data.monthlyRevenue.length === 0 ? (
                  <p className="text-sm text-stone-500">No captured transactions yet.</p>
                ) : (
                  <div className="space-y-3">
                    {data.monthlyRevenue.map((m) => {
                      const pct = Math.max(4, Math.round((Number(m.revenue) / maxMonthlyRevenue) * 100));
                      return (
                        <div key={m.month} className="space-y-1">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="font-mono font-medium text-stone-700">{m.month}</span>
                            <span className="font-semibold text-[#134E3A]">
                              ₹{Number(m.revenue).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                            <div className="h-full bg-[#134E3A] rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white border border-stone-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Receipt</th>
                      <th className="py-3 px-4 font-semibold">Booking</th>
                      <th className="py-3 px-4 font-semibold">Service</th>
                      <th className="py-3 px-4 font-semibold">Method</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {data.payments.map((p) => (
                      <tr key={String(p.id)}>
                        <td className="py-3 px-4 font-mono">{String(p.receipt_number || '—')}</td>
                        <td className="py-3 px-4 font-mono">{String(p.booking_code)}</td>
                        <td className="py-3 px-4">{String(p.listing_title)}</td>
                        <td className="py-3 px-4 uppercase">{String(p.method)}</td>
                        <td className="py-3 px-4 capitalize">{String(p.status)}</td>
                        <td className="py-3 px-4 text-right font-semibold tabular-nums">
                          ₹{Number(p.amount).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleUpdateProfile} className="max-w-xl bg-white border border-stone-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-stone-900">Update Partner Details</h2>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Primary Location (Anywhere in India)</label>
                <IndiaPlaceInput value={profLoc} onChange={setProfLoc} placeholder="e.g. Jaipur, Coorg, Alleppey…" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Description / Bio</label>
                <textarea
                  rows={4}
                  value={profDesc}
                  onChange={(e) => setProfDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
              {profMsg && (
                <p className="text-xs text-[#134E3A] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {profMsg}
                </p>
              )}
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#134E3A] text-white text-xs font-semibold rounded-lg hover:bg-[#0F3D2E]"
              >
                Save Partner Profile
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
