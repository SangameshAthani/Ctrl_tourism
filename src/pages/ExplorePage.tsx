import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Compass, ExternalLink, Grid, Map as MapIcon, Navigation, Search, SlidersHorizontal, Star } from 'lucide-react';
import { api } from '../services/api';
import type { Destination, Listing, RealWorldPlace } from '../types';
import { ListingCard } from '../components/ListingCard';
import { ResilientImage } from '../components/ResilientImage';
import { TourismMap, type MapMarkerItem } from '../components/TourismMap';
import { IndiaPlaceInput } from '../components/IndiaPlaceInput';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';

const TYPES = [
  { key: 'all', label: 'All Services' },
  { key: 'destination', label: 'Destinations' },
  { key: 'homestay', label: 'Homestays' },
  { key: 'guide', label: 'Tour Guides' },
  { key: 'cultural', label: 'Cultural Experiences' },
  { key: 'restaurant', label: 'Local Dining' },
  { key: 'live', label: 'Live India Landmarks' },
];

const QUICK_LIVE_CITIES = ['Jaipur', 'Varanasi', 'Leh', 'Munnar', 'Coorg', 'Rishikesh', 'Shillong', 'Goa'];

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const activeType = searchParams.get('type') || 'all';
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [locationFilter, setLocationFilter] = useState(searchParams.get('location') || '');
  const [destinationFilter, setDestinationFilter] = useState(searchParams.get('destination') || '');
  const [originCity, setOriginCity] = useState(searchParams.get('origin') || '');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(() => {
    const lat = Number(searchParams.get('lat'));
    const lng = Number(searchParams.get('lng'));
    return !Number.isNaN(lat) && !Number.isNaN(lng) && searchParams.get('lat') && searchParams.get('lng')
      ? { lat, lng }
      : null;
  });
  const [locating, setLocating] = useState(false);

  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '');
  const [language, setLanguage] = useState(searchParams.get('language') || '');
  const [amenity, setAmenity] = useState(searchParams.get('amenity') || '');
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [guests, setGuests] = useState(searchParams.get('guests') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'rating');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');

  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [livePlaces, setLivePlaces] = useState<RealWorldPlace[]>([]);
  const [liveCenter, setLiveCenter] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [nearbyPortalListings, setNearbyPortalListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [liveLoading, setLiveLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Keep local state synchronized whenever URL searchParams change (Navbar links, HomePage searches, browser back/forward)
  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setLocationFilter(searchParams.get('location') || '');
    setDestinationFilter(searchParams.get('destination') || '');
    setOriginCity(searchParams.get('origin') || '');
    setMaxPrice(searchParams.get('maxPrice') || '');
    setMinRating(searchParams.get('minRating') || '');
    setLanguage(searchParams.get('language') || '');
    setAmenity(searchParams.get('amenity') || '');
    setCheckIn(searchParams.get('checkIn') || '');
    setCheckOut(searchParams.get('checkOut') || '');
    setGuests(searchParams.get('guests') || '');
    setSort(searchParams.get('sort') || 'rating');

    const lat = Number(searchParams.get('lat'));
    const lng = Number(searchParams.get('lng'));
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && searchParams.get('lat') && searchParams.get('lng')) {
      setUserCoords({ lat, lng });
    } else {
      setUserCoords(null);
    }
  }, [searchParams]);

  const loadResults = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const destRes = await api.get('/destinations');
      setDestinations(destRes.data || []);

      if (activeType !== 'destination' && activeType !== 'live') {
        const params = new URLSearchParams();
        if (activeType !== 'all') params.set('type', activeType);
        if (q.trim()) params.set('q', q.trim());
        if (locationFilter.trim()) params.set('location', locationFilter.trim());
        if (destinationFilter.trim()) params.set('destination', destinationFilter.trim());
        if (maxPrice) params.set('maxPrice', maxPrice);
        if (minRating) params.set('minRating', minRating);
        if (language) params.set('language', language);
        if (amenity) params.set('amenity', amenity);
        if (checkIn && checkOut) {
          params.set('checkIn', checkIn);
          params.set('checkOut', checkOut);
        }
        if (guests) params.set('guests', guests);
        if (userCoords) {
          params.set('lat', String(userCoords.lat));
          params.set('lng', String(userCoords.lng));
        }
        params.set('sort', sort);

        const listRes = await api.get(`/listings?${params.toString()}`);
        setListings(listRes.data?.items || []);
        setTotal(listRes.data?.total || 0);
      }
    } catch {
      setErrorMsg('Unable to refresh directory right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [activeType, q, locationFilter, destinationFilter, maxPrice, minRating, language, amenity, checkIn, checkOut, guests, userCoords, sort]);

  const loadLiveDiscovery = useCallback(async () => {
    const queryTarget = destinationFilter.trim() || locationFilter.trim() || q.trim();
    const shouldFetchLive = activeType === 'live' || Boolean(queryTarget || userCoords);
    if (!shouldFetchLive) {
      setLivePlaces([]);
      setLiveCenter(null);
      setNearbyPortalListings([]);
      return;
    }

    setLiveLoading(true);
    try {
      const params = new URLSearchParams();
      if (queryTarget) params.set('q', queryTarget);
      if (userCoords && !queryTarget) {
        params.set('lat', String(userCoords.lat));
        params.set('lng', String(userCoords.lng));
      }
      const { data } = await api.get(`/places/discover?${params.toString()}`);
      setLiveCenter(data?.center || null);
      setLivePlaces(data?.places || []);
      setNearbyPortalListings(data?.nearbyListings || []);
    } catch {
      setLivePlaces([]);
    } finally {
      setLiveLoading(false);
    }
  }, [activeType, destinationFilter, locationFilter, q, userCoords]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadLiveDiscovery();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadLiveDiscovery]);

  useRealtimeEvents(
    ['listing_changed', 'destination_changed', 'availability_changed', 'review_changed'],
    () => {
      loadResults();
    }
  );

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setUserCoords({ lat, lng });
        setSort('nearest');
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const setCategoryTab = (typeKey: string) => {
    const next = new URLSearchParams(searchParams);
    if (typeKey === 'all') next.delete('type');
    else next.set('type', typeKey);
    setSearchParams(next);
  };

  const resetFilters = () => {
    setQ('');
    setLocationFilter('');
    setDestinationFilter('');
    setOriginCity('');
    setUserCoords(null);
    setMaxPrice('');
    setMinRating('');
    setLanguage('');
    setAmenity('');
    setCheckIn('');
    setCheckOut('');
    setGuests('');
    setSort('rating');
    setSearchParams({});
  };

  const filteredDestinations = destinations.filter((d) => {
    const matchesQ =
      !q.trim() || `${d.name} ${d.region} ${d.district} ${d.tagline}`.toLowerCase().includes(q.toLowerCase());
    const matchesLoc =
      !locationFilter.trim() ||
      `${d.name} ${d.district} ${d.region}`.toLowerCase().includes(locationFilter.trim().toLowerCase());
    const matchesDest =
      !destinationFilter.trim() ||
      `${d.name} ${d.district} ${d.region}`.toLowerCase().includes(destinationFilter.trim().toLowerCase());
    return matchesQ && matchesLoc && matchesDest;
  });

  const portalMarkers: MapMarkerItem[] =
    activeType === 'destination'
      ? filteredDestinations.map((d) => ({
          id: `dest-${d.id}`,
          title: d.name,
          location: d.district,
          category: d.region,
          lat: d.lat,
          lng: d.lng,
          linkTo: `/destinations/${d.slug}`,
          variant: 'portal',
        }))
      : (activeType === 'live' ? nearbyPortalListings : listings).map((l) => ({
          id: l.id,
          title: l.title,
          location: l.location,
          category: l.category_label,
          lat: l.lat,
          lng: l.lng,
          priceText: `₹${Number(l.price_per_unit).toLocaleString('en-IN')} / ${l.price_unit}`,
          distanceText: l.distance_km !== undefined ? `${l.distance_km.toFixed(1)} km` : undefined,
          linkTo: `/listings/${l.id}`,
          variant: 'portal',
        }));

  const liveMarkers: MapMarkerItem[] = livePlaces.map((p) => ({
    id: p.id,
    title: p.name,
    location: p.location,
    category: p.category,
    lat: p.lat,
    lng: p.lng,
    distanceText: p.distance_km !== undefined ? `${p.distance_km.toFixed(1)} km` : undefined,
    externalUrl: p.external_url,
    variant: 'live',
  }));

  const allMarkers = activeType === 'live' ? [...liveMarkers, ...portalMarkers] : [...portalMarkers, ...liveMarkers];
  const mapCenter = liveCenter
    ? { lat: liveCenter.lat, lng: liveCenter.lng }
    : userCoords || (allMarkers.length > 0 ? { lat: allMarkers[0].lat, lng: allMarkers[0].lng } : { lat: 21.1458, lng: 79.0882 });

  const renderLivePlacesSection = () => (
    <section className="space-y-5 pt-4 border-t border-stone-200">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-stone-900">
            Real-World Landmarks & Attractions {liveCenter ? `around ${liveCenter.label}` : 'Across India'}
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Real-time geographic data sourced live from Wikipedia & OpenStreetMap for any town, village, or city in India.
          </p>
        </div>
        {liveCenter && (
          <Link
            to={`/planner?destination=${encodeURIComponent(liveCenter.label)}${
              originCity ? `&origin=${encodeURIComponent(originCity)}` : ''
            }`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E] whitespace-nowrap shrink-0"
          >
            <Compass className="w-3.5 h-3.5" />
            Plan AI Trip to {liveCenter.label.split(',')[0]}
          </Link>
        )}
      </div>

      {/* Quick switchers across India */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-stone-500 mr-1">Jump to Indian hub:</span>
        {QUICK_LIVE_CITIES.map((city) => (
          <button
            key={city}
            type="button"
            onClick={() => {
              setDestinationFilter(city);
              setLocationFilter('');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              destinationFilter.toLowerCase() === city.toLowerCase()
                ? 'bg-[#7C5438] text-white border-[#7C5438]'
                : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
            }`}
          >
            {city}
          </button>
        ))}
      </div>

      {liveLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-xl bg-stone-200/60 animate-pulse" />
          ))}
        </div>
      ) : livePlaces.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-8 text-center text-sm text-stone-600">
          Select or type any city, town, or village in India above to load nearby real-world landmarks and viewpoints.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {livePlaces.map((place) => (
            <article
              key={place.id}
              className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between"
            >
              {place.image_url && (
                <div className="aspect-[16/10] bg-stone-100 overflow-hidden">
                  <ResilientImage src={place.image_url} alt={place.name} fallbackLabel={place.name} />
                </div>
              )}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                    <span className="truncate">
                      {place.category} · {place.source === 'wikipedia_live' ? 'Wikipedia Live' : 'OpenStreetMap'}
                    </span>
                    {place.distance_km !== undefined && (
                      <span className="font-mono font-medium text-[#7C5438] tabular-nums shrink-0">
                        {place.distance_km.toFixed(1)} km
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-stone-900 leading-snug">{place.name}</h3>
                  <p className="text-xs sm:text-sm text-stone-600 line-clamp-3 leading-relaxed">{place.description}</p>
                </div>

                <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#134E3A] hover:underline whitespace-nowrap"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Directions
                  </a>
                  {place.external_url && (
                    <a
                      href={place.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D5B79] hover:underline whitespace-nowrap"
                    >
                      Source Info
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-stone-900">
            Explore Local Tourism Across India
          </h1>
          <p className="text-sm text-stone-600 mt-1.5">
            Search verified homestays, local guides, cultural workshops, and real-time attractions for any destination in India.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'grid' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Grid View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'map' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            Map Discovery
          </button>
          <Link
            to="/states"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md text-[#1D5B79] hover:bg-white transition-colors whitespace-nowrap"
          >
            28 States & 8 UTs
          </Link>
          <Link
            to="/heritage-3d"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md text-[#134E3A] hover:bg-white transition-colors whitespace-nowrap"
          >
            <Box className="w-3.5 h-3.5" />
            3D Heritage
          </Link>
        </div>
      </div>

      {/* Category Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Explore categories">
        {TYPES.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeType === tab.key}
            onClick={() => setCategoryTab(tab.key)}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              activeType === tab.key
                ? 'bg-[#134E3A] text-white border-[#134E3A]'
                : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Clean Primary Filter Toolbar + Collapsible Advanced Drawer */}
      <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-3">
            <label htmlFor="filter-q" className="block text-xs font-semibold text-stone-600 mb-1">
              Keyword Search
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="filter-q"
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Haveli, tea estate, guide…"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="filter-loc" className="block text-xs font-semibold text-stone-600 mb-1">
              Location / Near Me
            </label>
            <IndiaPlaceInput
              id="filter-loc"
              icon="nav"
              value={locationFilter}
              onChange={setLocationFilter}
              onSelectPlace={(place) => {
                setLocationFilter(place.name);
                setUserCoords({ lat: place.lat, lng: place.lng });
              }}
              onUseGps={handleUseCurrentLocation}
              locating={locating}
              placeholder="Any Indian city or GPS…"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="filter-dest" className="block text-xs font-semibold text-stone-600 mb-1">
              Destination in India
            </label>
            <IndiaPlaceInput
              id="filter-dest"
              icon="pin"
              value={destinationFilter}
              onChange={setDestinationFilter}
              onSelectPlace={(place) => setDestinationFilter(place.name)}
              placeholder="Jaipur, Varanasi, Leh, Coorg…"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-sort" className="block text-xs font-semibold text-stone-600 mb-1">
              Sort By
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(e) => {
                const val = e.target.value;
                setSort(val);
                if (val === 'nearest' && !userCoords) {
                  handleUseCurrentLocation();
                }
              }}
              className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
            >
              <option value="rating">Highest Rated</option>
              <option value="nearest">Nearest to Location</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Added</option>
            </select>
          </div>

          <div className="lg:col-span-1 flex gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className={`w-full py-2.5 px-3 text-xs font-semibold border rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                showAdvanced ? 'border-[#134E3A] bg-[#F1F7F4] text-[#134E3A]' : 'border-stone-300 text-stone-700 hover:bg-stone-50'
              }`}
              title="More filters"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="lg:hidden">Filters</span>
            </button>
          </div>
        </div>

        {showAdvanced && (
          <div className="pt-4 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
            <div>
              <label htmlFor="filter-price" className="block text-xs font-semibold text-stone-600 mb-1">
                Max Price (₹)
              </label>
              <select
                id="filter-price"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
              >
                <option value="">Any Price</option>
                <option value="1500">Up to ₹1,500</option>
                <option value="2500">Up to ₹2,500</option>
                <option value="4000">Up to ₹4,000</option>
                <option value="6000">Up to ₹6,000</option>
              </select>
            </div>

            <div>
              <label htmlFor="filter-rating" className="block text-xs font-semibold text-stone-600 mb-1">
                Min Rating
              </label>
              <select
                id="filter-rating"
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
              >
                <option value="">All Ratings</option>
                <option value="4.5">4.5 ★ & above</option>
                <option value="4.8">4.8 ★ & above</option>
              </select>
            </div>

            <div>
              <label htmlFor="filter-lang" className="block text-xs font-semibold text-stone-600 mb-1">
                Language
              </label>
              <select
                id="filter-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
              >
                <option value="">Any Language</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Kannada">Kannada</option>
                <option value="Malayalam">Malayalam</option>
                <option value="Rajasthani">Rajasthani</option>
                <option value="Tamil">Tamil</option>
                <option value="Konkani">Konkani</option>
                <option value="Odia">Odia</option>
                <option value="Khasi">Khasi</option>
              </select>
            </div>

            <div>
              <label htmlFor="filter-amenity" className="block text-xs font-semibold text-stone-600 mb-1">
                Amenity / Trait
              </label>
              <input
                id="filter-amenity"
                type="text"
                value={amenity}
                onChange={(e) => setAmenity(e.target.value)}
                placeholder="Wi-Fi, Heritage, Coffee…"
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
              />
            </div>

            <div>
              <label htmlFor="filter-checkin" className="block text-xs font-semibold text-stone-600 mb-1">
                Check-in
              </label>
              <input
                id="filter-checkin"
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="filter-checkout" className="block text-xs font-semibold text-stone-600 mb-1">
                Check-out
              </label>
              <input
                id="filter-checkout"
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div className="flex gap-2 items-end">
              <div className="w-20 shrink-0">
                <label htmlFor="filter-guests" className="block text-xs font-semibold text-stone-600 mb-1">
                  Guests
                </label>
                <input
                  id="filter-guests"
                  type="number"
                  min={1}
                  max={20}
                  value={guests}
                  onChange={(e) => setGuests(e.target.value)}
                  placeholder="2"
                  className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="flex-1 py-2 px-3 text-xs font-semibold text-stone-700 border border-stone-300 rounded-lg hover:bg-stone-50 whitespace-nowrap"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4 text-xs text-red-900">
          <span>{errorMsg}</span>
          <button type="button" onClick={loadResults} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* Results Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-stone-600">
        <p className="tabular-nums">
          {activeType === 'live' ? (
            <>
              Showing <span className="font-semibold text-stone-900">{livePlaces.length}</span> real-world landmarks
              {liveCenter ? ` · ${liveCenter.label}` : ''}
            </>
          ) : (
            <>
              Showing{' '}
              <span className="font-semibold text-stone-900">
                {activeType === 'destination' ? filteredDestinations.length : total}
              </span>{' '}
              verified {activeType === 'destination' ? 'destinations across India' : 'services across India'}
              {originCity ? ` · From ${originCity}` : ''}
              {userCoords ? ` · Proximity (${userCoords.lat}, ${userCoords.lng})` : ''}
            </>
          )}
        </p>
        <div className="flex items-center gap-4">
          {userCoords && (
            <button
              type="button"
              onClick={() => setUserCoords(null)}
              className="text-xs font-semibold text-[#134E3A] underline"
            >
              Clear GPS
            </button>
          )}
          {(q || locationFilter || destinationFilter || maxPrice || minRating || language || amenity) && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {loading && activeType !== 'live' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-80 rounded-xl bg-stone-200/70 animate-pulse" />
          ))}
        </div>
      ) : viewMode === 'map' ? (
        <div className="space-y-6">
          <TourismMap
            markers={allMarkers}
            center={mapCenter}
            zoom={liveCenter || userCoords ? 11 : 5}
            heightClass="h-[520px]"
            onNavigate={(path) => navigate(path)}
          />
          {livePlaces.length > 0 && renderLivePlacesSection()}
        </div>
      ) : activeType === 'live' ? (
        <div className="space-y-10">
          {renderLivePlacesSection()}
          {nearbyPortalListings.length > 0 && (
            <section className="space-y-4 pt-4 border-t border-stone-200">
              <h2 className="font-editorial text-2xl font-semibold text-stone-900">
                Nearest Verified Stays & Guides to Book
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {nearbyPortalListings.map((item) => (
                  <ListingCard key={item.id} listing={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      ) : activeType === 'destination' ? (
        <div className="space-y-10">
          {filteredDestinations.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-3">
              <p className="text-base font-semibold text-stone-900">No curated destination cards matched that query.</p>
              <p className="text-sm text-stone-600">
                Real-time landmarks for this Indian place are shown below, or build a custom trip itinerary.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <button type="button" onClick={resetFilters} className="text-sm font-semibold text-[#134E3A] underline">
                  Clear all filters
                </button>
                {(destinationFilter.trim() || locationFilter.trim() || q.trim()) && (
                  <Link
                    to={`/planner?destination=${encodeURIComponent(
                      destinationFilter.trim() || locationFilter.trim() || q.trim()
                    )}${originCity ? `&origin=${encodeURIComponent(originCity)}` : ''}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#134E3A] text-white text-xs font-semibold rounded-lg hover:bg-[#0F3D2E]"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    Plan AI Trip to “{destinationFilter.trim() || locationFilter.trim() || q.trim()}”
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredDestinations.map((dest) => (
                <article
                  key={dest.id}
                  className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-all"
                >
                  <Link to={`/destinations/${dest.slug}`} className="aspect-[4/3] bg-stone-100 block">
                    <ResilientImage src={dest.image_url} alt={dest.name} fallbackLabel={dest.name} />
                  </Link>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-stone-500">
                        <span>
                          {dest.region} · {dest.best_season}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-stone-800 tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {dest.rating_avg.toFixed(1)}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-stone-900">{dest.name}</h3>
                      <p className="text-sm text-stone-600 line-clamp-2">{dest.tagline}</p>
                    </div>
                    <Link
                      to={`/destinations/${dest.slug}`}
                      className="inline-flex justify-center py-2 px-4 text-xs font-semibold text-white bg-[#134E3A] rounded-lg hover:bg-[#0F3D2E]"
                    >
                      Explore Destination
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
          {livePlaces.length > 0 && renderLivePlacesSection()}
        </div>
      ) : (
        <div className="space-y-10">
          {listings.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-3">
              <p className="text-base font-semibold text-stone-900">
                No direct bookable services matched in this exact location yet.
              </p>
              <p className="text-sm text-stone-600">
                Explore live real-world landmarks below, switch to nearest options across India, or generate a custom itinerary.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
                <button type="button" onClick={resetFilters} className="text-sm font-semibold text-[#134E3A] underline">
                  Reset all filters
                </button>
                {(destinationFilter.trim() || locationFilter.trim() || q.trim()) && (
                  <Link
                    to={`/planner?destination=${encodeURIComponent(
                      destinationFilter.trim() || locationFilter.trim() || q.trim()
                    )}${originCity ? `&origin=${encodeURIComponent(originCity)}` : ''}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#134E3A] text-white text-xs font-semibold rounded-lg hover:bg-[#0F3D2E]"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    Build AI Itinerary for “{destinationFilter.trim() || locationFilter.trim() || q.trim()}”
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {listings.map((item) => (
                <ListingCard key={item.id} listing={item} />
              ))}
            </div>
          )}

          {(livePlaces.length > 0 || liveLoading) && renderLivePlacesSection()}
        </div>
      )}
    </div>
  );
}
