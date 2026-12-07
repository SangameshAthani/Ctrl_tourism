import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar,
  Clock,
  Compass,
  Crosshair,
  ExternalLink,
  List,
  Map as MapIcon,
  MapPin,
  Navigation,
  Save,
  Search,
  Star,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { NearbyCategoryKey, NearbyItineraryDay, NearbyTourismPlace } from '../types';
import { IndiaPlaceInput } from './IndiaPlaceInput';
import { TourismMap, type MapMarkerItem } from './TourismMap';
import { ResilientImage } from './ResilientImage';
import { useAuth } from '../context/AuthContext';

const DISTANCE_OPTIONS = [5, 10, 25, 50, 100] as const;

const CATEGORY_OPTIONS: Array<{ key: NearbyCategoryKey; label: string }> = [
  { key: 'all', label: 'All Nearby' },
  { key: 'attraction', label: 'Attractions' },
  { key: 'waterfall', label: 'Waterfalls' },
  { key: 'fort_monument', label: 'Forts & Monuments' },
  { key: 'temple_heritage', label: 'Temples & Heritage' },
  { key: 'lake_viewpoint', label: 'Lakes & Viewpoints' },
  { key: 'nature_park', label: 'Nature & Forests' },
  { key: 'adventure', label: 'Adventure' },
  { key: 'museum', label: 'Museums' },
  { key: 'cultural', label: 'Cultural' },
  { key: 'restaurant', label: 'Local Dining' },
  { key: 'homestay_hotel', label: 'Homestays & Hotels' },
  { key: 'tour_guide', label: 'Local Guides' },
];

const INTEREST_CHIPS = ['Heritage', 'Waterfall', 'Nature', 'Temple', 'Fort', 'Culture', 'Food', 'Adventure'];

interface NearbyBusinessLite {
  id: number;
  title: string;
  subtitle: string;
  listing_type: string;
  category_label: string;
  location: string;
  price_per_unit: number;
  price_unit: string;
  rating_avg: number;
  review_count: number;
  images: string[];
  distance_km: number;
}

interface ExploreAroundYouProps {
  initialDestination?: string;
  initialLat?: number;
  initialLng?: number;
  defaultRadiusKm?: number;
  compact?: boolean;
}

function originLabel(origin: NearbyTourismPlace['data_origin']): string {
  switch (origin) {
    case 'portal_verified':
      return 'Verified Portal';
    case 'wikipedia_live':
      return 'Live Wikipedia';
    case 'openstreetmap_live':
      return 'Live OpenStreetMap';
    default:
      return 'State Directory Reference';
  }
}

export function ExploreAroundYou({
  initialDestination = 'Hampi',
  initialLat,
  initialLng,
  defaultRadiusKm = 25,
  compact = false,
}: ExploreAroundYouProps) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [destinationInput, setDestinationInput] = useState(initialDestination);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(
    typeof initialLat === 'number' && typeof initialLng === 'number' ? { lat: initialLat, lng: initialLng } : null
  );
  const [radiusKm, setRadiusKm] = useState<number>(defaultRadiusKm);
  const [category, setCategory] = useState<NearbyCategoryKey>('all');
  const [sortBy, setSortBy] = useState<'recommended' | 'distance' | 'rating'>('recommended');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [keywordFilter, setKeywordFilter] = useState('');
  const [viewMode, setViewMode] = useState<'split' | 'list' | 'map'>('split');

  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [centerInfo, setCenterInfo] = useState<{ lat: number; lng: number; label: string; state?: string } | null>(null);
  const [places, setPlaces] = useState<NearbyTourismPlace[]>([]);
  const [extendedPopular, setExtendedPopular] = useState<NearbyTourismPlace[]>([]);
  const [nearbyBusinesses, setNearbyBusinesses] = useState<NearbyBusinessLite[]>([]);
  const [sourcesUsed, setSourcesUsed] = useState<string[]>([]);

  const [detailPlace, setDetailPlace] = useState<NearbyTourismPlace | null>(null);

  // Automatic Nearby Trip Itinerary State
  const [tripDrawerOpen, setTripDrawerOpen] = useState(false);
  const [tripDaysCount, setTripDaysCount] = useState(2);
  const [tripLoading, setTripLoading] = useState(false);
  const [tripSummary, setTripSummary] = useState('');
  const [tripDays, setTripDays] = useState<NearbyItineraryDay[]>([]);
  const [savingTrip, setSavingTrip] = useState(false);
  const [savedTripNotice, setSavedTripNotice] = useState('');

  // Sync automatically whenever parent changes destination or coordinates (e.g., DestinationDetailPage or SmartPlannerPage)
  useEffect(() => {
    if (initialDestination && initialDestination !== destinationInput) {
      setDestinationInput(initialDestination);
    }
    if (typeof initialLat === 'number' && typeof initialLng === 'number') {
      setSelectedCoords({ lat: initialLat, lng: initialLng });
    } else if (initialDestination) {
      setSelectedCoords(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDestination, initialLat, initialLng]);

  const fetchNearby = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const params = new URLSearchParams();
      if (destinationInput.trim()) params.set('q', destinationInput.trim());
      if (selectedCoords) {
        params.set('lat', String(selectedCoords.lat));
        params.set('lng', String(selectedCoords.lng));
      }
      params.set('radius', String(radiusKm));
      params.set('category', category);
      params.set('sort', sortBy);
      if (selectedInterests.length > 0) params.set('interests', selectedInterests.join(','));

      const { data } = await api.get(`/nearby/discover?${params.toString()}`);
      setCenterInfo(data.center || null);
      setPlaces(data.places || []);
      setExtendedPopular(data.extendedPopular || []);
      setNearbyBusinesses(data.nearbyBusinesses || []);
      setSourcesUsed(data.sourcesUsed || []);
    } catch {
      setErrorMsg('Could not refresh nearby discoveries right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [destinationInput, selectedCoords, radiusKm, category, sortBy, selectedInterests]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchNearby();
    }, 240);
    return () => clearTimeout(timer);
  }, [fetchNearby]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoNotice('Geolocation is not supported by this browser. Enter any city or click on the map.');
      return;
    }
    setLocating(true);
    setGeoNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setSelectedCoords({ lat, lng });
        setDestinationInput(`Current Location (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
        setLocating(false);
      },
      () => {
        setGeoNotice('Location permission was not granted. You can search any Indian town or click on the map.');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 9000 }
    );
  };

  const handleMapClickSelect = (coords: { lat: number; lng: number }) => {
    setSelectedCoords(coords);
    setDestinationInput(`Selected Point (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`);
  };

  const toggleInterest = (item: string) => {
    setSelectedInterests((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const visiblePlaces = useMemo(() => {
    const q = keywordFilter.trim().toLowerCase();
    if (!q) return places;
    return places.filter((p) =>
      `${p.name} ${p.categoryLabel} ${p.location} ${p.description}`.toLowerCase().includes(q)
    );
  }, [places, keywordFilter]);

  const mapMarkers: MapMarkerItem[] = useMemo(() => {
    const list: MapMarkerItem[] = [];
    if (centerInfo) {
      list.push({
        id: 'selected-center',
        title: centerInfo.label,
        location: centerInfo.state || 'Selected Destination',
        category: 'Selected Destination Center',
        categoryKey: 'center',
        lat: centerInfo.lat,
        lng: centerInfo.lng,
        variant: 'center',
      });
    }
    for (const p of visiblePlaces) {
      list.push({
        id: p.id,
        title: p.name,
        location: p.location,
        category: p.categoryLabel,
        categoryKey: p.categoryKey,
        lat: p.lat,
        lng: p.lng,
        distanceText: `${p.distance_km.toFixed(1)} km`,
        travelTimeText: p.travel_time_min ? `~${p.travel_time_min} min drive` : undefined,
        ratingText: p.rating_avg ? `${p.rating_avg.toFixed(1)} (${p.review_count || 0})` : undefined,
        openingHours: p.opening_hours,
        priceText: p.price_text,
        description: p.description,
        linkTo: p.portal_link,
        externalUrl: p.external_url,
        variant: p.data_origin === 'portal_verified' ? 'portal' : 'live',
      });
    }
    return list;
  }, [centerInfo, visiblePlaces]);

  const mapZoom = radiusKm <= 5 ? 13 : radiusKm <= 10 ? 12 : radiusKm <= 25 ? 11 : radiusKm <= 50 ? 10 : 9;

  const handlePlanNearbyTrip = async (daysCountOverride?: number) => {
    const count = daysCountOverride ?? tripDaysCount;
    setTripDrawerOpen(true);
    setTripLoading(true);
    setSavedTripNotice('');
    try {
      const pool = visiblePlaces.length > 0 ? visiblePlaces : [...places, ...extendedPopular];
      const { data } = await api.post('/nearby/itinerary', {
        destinationLabel: centerInfo?.label || destinationInput || 'India',
        daysCount: count,
        places: pool,
      });
      setTripSummary(data.summary || '');
      setTripDays(data.days || []);
    } catch {
      setTripSummary('Unable to generate nearby trip right now.');
    } finally {
      setTripLoading(false);
    }
  };

  const handleUpdateSlot = (dayIdx: number, slotIdx: number, field: 'placeName' | 'notes', value: string) => {
    setTripDays((prev) =>
      prev.map((d, di) =>
        di !== dayIdx
          ? d
          : {
              ...d,
              slots: d.slots.map((s, si) => (si !== slotIdx ? s : { ...s, [field]: value })),
            }
      )
    );
  };

  const handleSaveNearbyItinerary = async () => {
    if (tripDays.length === 0) return;
    setSavingTrip(true);
    setSavedTripNotice('');
    try {
      const destLabel = centerInfo?.label || destinationInput || 'India';
      await api.post('/nearby/itinerary/save', {
        destinationName: destLabel,
        interests: selectedInterests.length ? selectedInterests : ['Nearby Discovery'],
        itinerary: {
          summary: tripSummary,
          days: tripDays,
        },
      });
      setSavedTripNotice(
        user
          ? `Saved to ${user.fullName}'s trip planner account.`
          : 'Saved to portal database. Sign in anytime to sync across devices.'
      );
    } catch {
      setSavedTripNotice('Could not save right now. Please try again.');
    } finally {
      setSavingTrip(false);
    }
  };

  return (
    <section
      aria-label="Explore Around You"
      className={`${compact ? 'py-8' : 'py-12'} space-y-8`}
    >
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-stone-200 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-stone-900 text-balance">
            Explore Around You
          </h2>
          <p className="text-sm sm:text-base text-stone-600">
            Your next unforgettable experience might be just around the corner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handlePlanNearbyTrip()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#134E3A] hover:bg-[#0F3D2E] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Calendar className="w-4 h-4 shrink-0" />
            Plan My Nearby Trip
          </button>

          <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg">
            {(
              [
                { id: 'split', label: 'Split', icon: Compass },
                { id: 'list', label: 'List View', icon: List },
                { id: 'map', label: 'Map View', icon: MapIcon },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    viewMode === mode.id ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive Controls Bar */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          {/* Destination Autocomplete */}
          <div className="md:col-span-5">
            <label htmlFor="nearby-dest-input" className="block text-xs font-semibold text-stone-700 mb-1">
              Destination (City, Town, Village, State or UT)
            </label>
            <IndiaPlaceInput
              id="nearby-dest-input"
              icon="pin"
              value={destinationInput}
              onChange={(val) => {
                setDestinationInput(val);
                if (selectedCoords) setSelectedCoords(null);
              }}
              onSelectPlace={(p) => {
                setDestinationInput(p.displayName || p.name);
                setSelectedCoords({ lat: p.lat, lng: p.lng });
              }}
              onUseGps={handleUseMyLocation}
              locating={locating}
              placeholder="Search Jaipur, Hampi, Shillong, Coorg, Leh…"
            />
          </div>

          {/* Search within nearby */}
          <div className="md:col-span-3">
            <label htmlFor="nearby-filter-kw" className="block text-xs font-semibold text-stone-700 mb-1">
              Filter Nearby Results
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="nearby-filter-kw"
                type="text"
                value={keywordFilter}
                onChange={(e) => setKeywordFilter(e.target.value)}
                placeholder="Fort, waterfall, temple…"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
              />
            </div>
          </div>

          {/* Sort */}
          <div className="md:col-span-2">
            <label htmlFor="nearby-sort" className="block text-xs font-semibold text-stone-700 mb-1">
              Sort By
            </label>
            <select
              id="nearby-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'recommended' | 'distance' | 'rating')}
              className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
            >
              <option value="recommended">Smart Match</option>
              <option value="distance">Nearest First</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>

          {/* Explicit GPS button */}
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              className="w-full py-2.5 px-3 text-xs font-semibold border border-stone-300 text-stone-800 hover:bg-stone-50 rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#134E3A] shrink-0" />
              {locating ? 'Locating…' : 'Use My Location'}
            </button>
          </div>
        </div>

        {/* Distance Radius + Interests Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 border-t border-stone-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-stone-600 mr-1">Distance Radius:</span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg">
              {DISTANCE_OPTIONS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setRadiusKm(km)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors tabular-nums whitespace-nowrap ${
                    radiusKm === km ? 'bg-[#134E3A] text-white' : 'text-stone-700 hover:bg-white'
                  }`}
                >
                  Within {km} km
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-stone-600 mr-1">Interests:</span>
            {INTEREST_CHIPS.map((chip) => {
              const active = selectedInterests.includes(chip);
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => toggleInterest(chip)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1D5B79] text-white border-[#1D5B79]'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>

        {/* 12-Category Scrollable Filter Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORY_OPTIONS.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategory(cat.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                category === cat.key
                  ? 'bg-[#134E3A] text-white border-[#134E3A]'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {geoNotice && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{geoNotice}</p>}
      </div>

      {/* Summary & Transparent Data Attribution */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
        <p className="tabular-nums">
          {centerInfo ? (
            <>
              Showing <strong className="text-stone-900">{visiblePlaces.length}</strong> places within{' '}
              <strong className="text-stone-900">{radiusKm} km</strong> of{' '}
              <strong className="text-stone-900">{centerInfo.label}</strong>
              {' · '}
              <span className="font-mono">
                {centerInfo.lat.toFixed(4)}°N, {centerInfo.lng.toFixed(4)}°E
              </span>
            </>
          ) : (
            'Discovering nearby places across India…'
          )}
        </p>
        {sourcesUsed.length > 0 && (
          <p className="text-stone-500">Sources: {sourcesUsed.join(' · ')}</p>
        )}
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between text-xs text-red-900">
          <span>{errorMsg}</span>
          <button type="button" onClick={fetchNearby} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* Main Split / Map / List Content */}
      <div
        className={
          viewMode === 'split'
            ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
            : 'space-y-6'
        }
      >
        {/* Interactive Map Column */}
        {(viewMode === 'split' || viewMode === 'map') && (
          <div className={viewMode === 'split' ? 'lg:col-span-5 lg:sticky lg:top-20' : 'w-full'}>
            <TourismMap
              markers={mapMarkers}
              center={centerInfo ? { lat: centerInfo.lat, lng: centerInfo.lng } : undefined}
              zoom={mapZoom}
              heightClass={viewMode === 'map' ? 'h-[520px]' : 'h-[480px]'}
              onNavigate={(link) => navigate(link)}
              onMapClick={handleMapClickSelect}
              onViewDetails={(m) => {
                const match = visiblePlaces.find((p) => p.id === m.id);
                if (match) setDetailPlace(match);
              }}
              showCategoryLegend
            />
          </div>
        )}

        {/* Discovered Places Cards Column */}
        {(viewMode === 'split' || viewMode === 'list') && (
          <div className={viewMode === 'split' ? 'lg:col-span-7 space-y-5' : 'space-y-5'}>
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-64 rounded-xl bg-stone-200/60 animate-pulse" />
                ))}
              </div>
            ) : visiblePlaces.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-8 text-center space-y-3">
                <p className="text-sm font-semibold text-stone-900">
                  No places found within {radiusKm} km for this category filter.
                </p>
                <p className="text-xs text-stone-600">
                  Try expanding the radius to 50 km or 100 km, switching to All Nearby, or clicking another region on the map.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {radiusKm < 100 && (
                    <button
                      type="button"
                      onClick={() => setRadiusKm(radiusKm < 50 ? 50 : 100)}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#134E3A] text-white rounded-lg"
                    >
                      Expand to {radiusKm < 50 ? '50 km' : '100 km'}
                    </button>
                  )}
                  {category !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setCategory('all')}
                      className="px-3.5 py-2 text-xs font-semibold border border-stone-300 text-stone-700 rounded-lg"
                    >
                      Show All Categories
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className={`grid grid-cols-1 ${viewMode === 'list' ? 'md:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
                {visiblePlaces.map((place, index) => (
                  <motion.article
                    key={place.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: Math.min(index * 0.025, 0.2) }}
                    className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
                  >
                    <div>
                      {place.image_url && (
                        <div className="aspect-[16/10] bg-stone-100 overflow-hidden">
                          <ResilientImage
                            src={place.image_url}
                            alt={place.name}
                            fallbackLabel={place.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                          <span className="truncate font-medium text-stone-700">{place.categoryLabel}</span>
                          <span className="font-mono font-semibold text-[#134E3A] tabular-nums shrink-0">
                            {place.distance_km.toFixed(1)} km
                          </span>
                        </div>

                        <h3 className="text-base font-semibold text-stone-900 leading-snug">{place.name}</h3>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500 tabular-nums">
                          <span>{originLabel(place.data_origin)}</span>
                          {place.travel_time_min !== undefined && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-stone-700 font-medium">
                                ~{place.travel_time_min} min ({place.road_distance_km ?? place.distance_km} km road)
                              </span>
                            </>
                          )}
                          {place.rating_avg !== undefined && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-0.5 font-semibold text-stone-800">
                                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                {place.rating_avg.toFixed(1)}
                                {place.review_count ? ` (${place.review_count})` : ''}
                              </span>
                            </>
                          )}
                          {place.unesco_or_asi && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#7C5438] font-medium">{place.unesco_or_asi}</span>
                            </>
                          )}
                        </div>

                        <p className="text-xs sm:text-sm text-stone-600 line-clamp-3 leading-relaxed">
                          {place.description}
                        </p>

                        {place.opening_hours && (
                          <p className="text-[11px] text-stone-600 flex items-center gap-1.5 pt-0.5">
                            <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <span className="truncate">Hours: {place.opening_hours}</span>
                          </p>
                        )}

                        {place.price_text && (
                          <p className="text-xs font-semibold text-[#134E3A] tabular-nums pt-0.5">{place.price_text}</p>
                        )}
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-stone-100 flex items-center justify-between gap-2">
                      {place.portal_link ? (
                        <Link
                          to={place.portal_link}
                          className="text-xs font-semibold text-[#134E3A] hover:underline whitespace-nowrap"
                        >
                          View Details
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDetailPlace(place)}
                          className="text-xs font-semibold text-[#134E3A] hover:underline whitespace-nowrap"
                        >
                          View Details
                        </button>
                      )}

                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D5B79] hover:underline whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Get Directions
                      </a>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}

            {/* Popular Attractions Slightly Farther Away */}
            {extendedPopular.length > 0 && (
              <div className="pt-4 border-t border-stone-200 space-y-3">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    Popular Attractions Beyond {radiusKm} km
                  </h3>
                  <p className="text-xs text-stone-600">
                    Worth adding for a day excursion from {centerInfo?.label || destinationInput}.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {extendedPopular.slice(0, 4).map((ext) => (
                    <div
                      key={ext.id}
                      className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] text-stone-500">
                          {ext.categoryLabel} · <span className="font-mono tabular-nums">{ext.distance_km.toFixed(1)} km</span>
                          {ext.unesco_or_asi ? ` · ${ext.unesco_or_asi}` : ''}
                        </p>
                        <p className="text-sm font-semibold text-stone-900 truncate">{ext.name}</p>
                        <p className="text-xs text-stone-600 line-clamp-2">{ext.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDestinationInput(ext.name);
                          setSelectedCoords({ lat: ext.lat, lng: ext.lng });
                        }}
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-stone-300 text-stone-800 rounded-lg hover:border-[#134E3A] whitespace-nowrap shrink-0"
                      >
                        Explore Here
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Nearby Verified Local Businesses */}
      {nearbyBusinesses.length > 0 && (
        <div className="pt-6 border-t border-stone-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h3 className="font-editorial text-xl font-semibold text-stone-900">
                Nearby Homestays, Local Guides, Dining & Craft Businesses
              </h3>
              <p className="text-xs sm:text-sm text-stone-600">
                Book directly with verified community hosts, regional guides, and local artisans sorted by proximity.
              </p>
            </div>
            <Link
              to={`/explore?destination=${encodeURIComponent(centerInfo?.label?.split(',')[0] || destinationInput)}`}
              className="text-xs font-semibold text-[#134E3A] hover:underline whitespace-nowrap"
            >
              Browse full business directory
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {nearbyBusinesses.map((biz) => (
              <Link
                key={biz.id}
                to={`/listings/${biz.id}`}
                className="bg-white border border-stone-200 rounded-xl p-4 flex items-center gap-4 hover:border-[#134E3A] transition-colors"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                  <ResilientImage src={biz.images?.[0]} alt={biz.title} fallbackLabel={biz.title} />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[11px] text-stone-500 truncate">
                    {biz.category_label} · <span className="font-mono tabular-nums">{biz.distance_km.toFixed(1)} km</span>
                  </p>
                  <p className="text-sm font-semibold text-stone-900 truncate">{biz.title}</p>
                  <p className="text-xs text-stone-600 truncate">{biz.location}</p>
                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <span className="font-semibold text-[#134E3A] tabular-nums">
                      ₹{Number(biz.price_per_unit).toLocaleString('en-IN')}/{biz.price_unit}
                    </span>
                    {biz.review_count > 0 && (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-stone-700 tabular-nums">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {Number(biz.rating_avg).toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Plan My Nearby Trip Customizable Itinerary Drawer/Panel */}
      <AnimatePresence>
        {tripDrawerOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            className="bg-white border border-stone-300 rounded-2xl p-6 space-y-5 shadow-md"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-4">
              <div>
                <h3 className="font-editorial text-xl font-semibold text-stone-900">
                  Nearby Trip Plan — {centerInfo?.label || destinationInput}
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 mt-0.5">{tripSummary}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Trip duration"
                  value={tripDaysCount}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setTripDaysCount(n);
                    handlePlanNearbyTrip(n);
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold border border-stone-300 rounded-lg"
                >
                  <option value={1}>1 Day</option>
                  <option value={2}>2 Days</option>
                  <option value={3}>3 Days</option>
                </select>
                <button
                  type="button"
                  onClick={handleSaveNearbyItinerary}
                  disabled={savingTrip || tripLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#134E3A] hover:bg-[#0F3D2E] text-white text-xs font-semibold rounded-lg disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingTrip ? 'Saving…' : 'Save Itinerary'}
                </button>
                <button
                  type="button"
                  onClick={() => setTripDrawerOpen(false)}
                  aria-label="Close itinerary planner"
                  className="p-1.5 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {savedTripNotice && (
              <p className="text-xs font-medium text-[#134E3A] bg-[#F1F7F4] border border-emerald-200 rounded-lg px-3 py-2">
                {savedTripNotice}
              </p>
            )}

            {tripLoading ? (
              <div className="h-36 rounded-xl bg-stone-100 animate-pulse" />
            ) : (
              <div className="space-y-4">
                {tripDays.map((day, dIdx) => (
                  <div key={day.dayNumber} className="border border-stone-200 rounded-xl p-4 space-y-3 bg-[#FAFBF9]">
                    <h4 className="text-sm font-semibold text-stone-900">
                      Day {day.dayNumber}: {day.title}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {day.slots.map((slot, sIdx) => (
                        <div key={slot.period} className="bg-white border border-stone-200 rounded-lg p-3 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-stone-500">
                            <span className="font-semibold text-[#134E3A]">{slot.period}</span>
                            <span>
                              {slot.categoryLabel}
                              {slot.distanceKm !== undefined ? ` · ${slot.distanceKm.toFixed(1)} km` : ''}
                            </span>
                          </div>
                          <input
                            type="text"
                            aria-label={`Day ${day.dayNumber} ${slot.period} place`}
                            value={slot.placeName}
                            onChange={(e) => handleUpdateSlot(dIdx, sIdx, 'placeName', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-semibold text-stone-900 border border-stone-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
                          />
                          <textarea
                            rows={2}
                            aria-label={`Day ${day.dayNumber} ${slot.period} notes`}
                            value={slot.notes}
                            onChange={(e) => handleUpdateSlot(dIdx, sIdx, 'notes', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs text-stone-600 border border-stone-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
                          />
                          {slot.lat !== undefined && slot.lng !== undefined && (
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${slot.lat},${slot.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D5B79] hover:underline"
                            >
                              <Navigation className="w-3 h-3" />
                              Route Directions
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Place Details Modal */}
      {detailPlace && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={detailPlace.name}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setDetailPlace(null)}
        >
          <div
            className="bg-white border border-stone-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {detailPlace.image_url && (
              <div className="aspect-[16/9] bg-stone-100">
                <ResilientImage src={detailPlace.image_url} alt={detailPlace.name} fallbackLabel={detailPlace.name} />
              </div>
            )}
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-stone-500">
                    {detailPlace.categoryLabel} · {originLabel(detailPlace.data_origin)}
                  </p>
                  <h3 className="font-editorial text-xl font-semibold text-stone-900 mt-0.5">{detailPlace.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailPlace(null)}
                  aria-label="Close place details"
                  className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-stone-700 leading-relaxed">{detailPlace.description}</p>

              <div className="space-y-1.5 text-xs text-stone-600 pt-2 border-t border-stone-100 tabular-nums">
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#134E3A]" />
                  <span>
                    {detailPlace.location} · {detailPlace.distance_km.toFixed(1)} km straight-line
                    {detailPlace.travel_time_min ? ` · ~${detailPlace.travel_time_min} min drive` : ''}
                  </span>
                </p>
                <p className="font-mono text-[11px] text-stone-500">
                  Coordinates: {detailPlace.lat.toFixed(5)}°N, {detailPlace.lng.toFixed(5)}°E
                </p>
                {detailPlace.opening_hours ? (
                  <p className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#134E3A]" />
                    <span>Opening hours (OSM): {detailPlace.opening_hours}</span>
                  </p>
                ) : (
                  <p className="text-stone-500">
                    Opening hours, entry fees & seasonal timings should be confirmed with the official local operator or state tourism portal.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDestinationInput(detailPlace.name);
                      setSelectedCoords({ lat: detailPlace.lat, lng: detailPlace.lng });
                      setDetailPlace(null);
                    }}
                    className="px-3.5 py-2 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E]"
                  >
                    Discover Around Here
                  </button>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${detailPlace.lat},${detailPlace.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-stone-300 text-stone-800 rounded-lg hover:bg-stone-50"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Get Directions
                  </a>
                </div>
                {detailPlace.external_url && (
                  <a
                    href={detailPlace.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D5B79] hover:underline"
                  >
                    Official / Source
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
