import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, ExternalLink, MapPin, Navigation, Search } from 'lucide-react';
import { api } from '../services/api';
import type { IndiaRegionZone, IndiaStateUT } from '../data/indiaStatesAndUTs';
import { ExploreAroundYou } from '../components/ExploreAroundYou';

interface StateWithPortalData extends IndiaStateUT {
  portalDestinationsCount: number;
  portalListingsCount: number;
  portalDestinations: Array<{
    id: number;
    name: string;
    slug: string;
    district: string;
    tagline: string;
    lat: number;
    lng: number;
    image_url: string;
  }>;
}

interface AuthoritativeSource {
  name: string;
  url: string;
  scope: string;
}

const ZONE_FILTERS: Array<{ id: 'all' | 'state' | 'ut' | IndiaRegionZone; label: string }> = [
  { id: 'all', label: 'All 36 (28 States + 8 UTs)' },
  { id: 'state', label: '28 States' },
  { id: 'ut', label: '8 Union Territories' },
  { id: 'North', label: 'North' },
  { id: 'South', label: 'South' },
  { id: 'West', label: 'West' },
  { id: 'East', label: 'East' },
  { id: 'Central', label: 'Central' },
  { id: 'Northeast', label: 'Northeast' },
  { id: 'Islands', label: 'Islands' },
];

export function StatesExplorerPage() {
  const [states, setStates] = useState<StateWithPortalData[]>([]);
  const [sources, setSources] = useState<AuthoritativeSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterKey, setFilterKey] = useState<'all' | 'state' | 'ut' | IndiaRegionZone>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStateCode, setSelectedStateCode] = useState<string>('KA');
  const [nearbyFocus, setNearbyFocus] = useState<{ name: string; lat: number; lng: number }>({
    name: 'Group of Monuments at Hampi',
    lat: 15.335,
    lng: 76.46,
  });

  useEffect(() => {
    api
      .get('/india/states')
      .then((res) => {
        setStates(res.data?.states || []);
        setSources(res.data?.authoritativeSources || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredStates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return states.filter((st) => {
      const matchesFilter =
        filterKey === 'all'
          ? true
          : filterKey === 'state' || filterKey === 'ut'
            ? st.type === filterKey
            : st.zone === filterKey;
      const matchesSearch =
        !q ||
        st.name.toLowerCase().includes(q) ||
        st.capital.toLowerCase().includes(q) ||
        st.keyDistricts.some((d) => d.toLowerCase().includes(q)) ||
        st.spots.some((sp) => sp.name.toLowerCase().includes(q) || sp.district.toLowerCase().includes(q));
      return matchesFilter && matchesSearch;
    });
  }, [states, filterKey, searchQuery]);

  const activeState = useMemo(
    () => states.find((s) => s.code === selectedStateCode) || filteredStates[0] || states[0] || null,
    [states, filteredStates, selectedStateCode]
  );

  const handleSelectState = (st: StateWithPortalData) => {
    setSelectedStateCode(st.code);
    const primary = st.spots[0];
    setNearbyFocus({
      name: primary ? primary.name : st.name,
      lat: primary ? primary.lat : st.lat,
      lng: primary ? primary.lng : st.lng,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Header */}
      <div className="border-b border-stone-200 pb-6 space-y-3">
        <p className="text-xs font-medium text-[#134E3A]">
          All-India Authoritative Coverage · 28 States & 8 Union Territories
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-stone-900 text-balance">
          State & Union Territory Tourism Directory of India
        </h1>
        <p className="text-sm sm:text-base text-stone-600 max-w-3xl">
          Browse verified destinations by Indian State, Union Territory, and district. Click any state or landmark to
          automatically discover nearby attractions, verified local homestays, and official state tourism portals.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by State, UT, District, or Landmark…"
              className="w-full pl-9 pr-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
            />
          </div>
          <p className="text-xs text-stone-500 tabular-nums">
            Showing <strong className="text-stone-900">{filteredStates.length}</strong> of 36 States & Union Territories
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {ZONE_FILTERS.map((zf) => (
            <button
              key={zf.id}
              type="button"
              onClick={() => setFilterKey(zf.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                filterKey === zf.id
                  ? 'bg-[#134E3A] text-white border-[#134E3A]'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
              }`}
            >
              {zf.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Master-Detail Layout */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-32 bg-stone-200/70 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: 36 States & UTs Selector Grid */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 max-h-[640px] overflow-y-auto pr-1">
            {filteredStates.map((st) => {
              const selected = activeState?.code === st.code;
              return (
                <button
                  key={st.code}
                  type="button"
                  onClick={() => handleSelectState(st)}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-[#F1F7F4] border-[#134E3A]'
                      : 'bg-white border-stone-200 hover:border-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                    <span>
                      {st.type === 'ut' ? 'Union Territory' : 'State'} · {st.zone}
                    </span>
                    <span className="font-mono tabular-nums text-stone-600">{st.spots.length} highlights</span>
                  </div>
                  <p className="text-base font-semibold text-stone-900 mt-0.5">{st.name}</p>
                  <p className="text-xs text-stone-600 mt-0.5 truncate">
                    Capital: {st.capital}
                    {st.portalListingsCount > 0 ? ` · ${st.portalListingsCount} bookable services` : ''}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right: Active State / UT Detail Card */}
          {activeState && (
            <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#7C5438]">
                    {activeState.type === 'ut' ? 'Union Territory of India' : 'State of India'} · {activeState.zone} Zone
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-stone-900">
                    {activeState.name}
                  </h2>
                  <p className="text-xs text-stone-600">
                    Capital: {activeState.capital} · Key Tourism Districts: {activeState.keyDistricts.join(', ')}
                  </p>
                </div>

                <a
                  href={activeState.officialTourismUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-stone-300 text-stone-800 rounded-lg hover:bg-stone-50 whitespace-nowrap"
                >
                  Official Tourism Portal
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {/* Authoritative Tourist Spots in this State/UT */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-stone-900">
                  Featured Heritage, Nature & Cultural Spots in {activeState.name}
                </h3>
                <div className="space-y-3">
                  {activeState.spots.map((spot) => (
                    <div
                      key={spot.name}
                      className="p-4 rounded-xl border border-stone-200 bg-[#FAFBF9] flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-xs text-stone-500">
                          {spot.district} District
                          {spot.unescoOrAsi ? ` · ${spot.unescoOrAsi}` : ''}
                        </p>
                        <h4 className="text-base font-semibold text-stone-900">{spot.name}</h4>
                        <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{spot.summary}</p>
                        <p className="text-[11px] font-mono text-stone-500 tabular-nums">
                          {spot.lat.toFixed(4)}°N, {spot.lng.toFixed(4)}°E
                        </p>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setNearbyFocus({ name: spot.name, lat: spot.lat, lng: spot.lng });
                            document.getElementById('state-nearby-section')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E] whitespace-nowrap"
                        >
                          Explore Nearby
                        </button>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D5B79] hover:underline whitespace-nowrap"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          Directions
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Portal Bookable Destinations in this State */}
              {activeState.portalDestinations.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-stone-100">
                  <h3 className="text-sm font-semibold text-stone-900">
                    Bookable Destinations on Portal ({activeState.portalDestinations.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {activeState.portalDestinations.map((pd) => (
                      <Link
                        key={pd.id}
                        to={`/destinations/${pd.slug}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-stone-200 hover:border-[#134E3A] rounded-lg text-stone-900"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#134E3A]" />
                        {pd.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-100">
                <Link
                  to={`/explore?destination=${encodeURIComponent(activeState.name)}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E]"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Search Stays & Guides in {activeState.name}
                </Link>
                <Link
                  to={`/planner?destination=${encodeURIComponent(activeState.name)}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-stone-300 text-stone-800 rounded-lg hover:bg-stone-50"
                >
                  Plan AI Itinerary
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Embedded Automatic Nearby Discovery synced to chosen State/UT spot */}
      <div id="state-nearby-section" className="pt-4 border-t border-stone-200">
        <ExploreAroundYou
          initialDestination={nearbyFocus.name}
          initialLat={nearbyFocus.lat}
          initialLng={nearbyFocus.lng}
          defaultRadiusKm={25}
          compact
        />
      </div>

      {/* Authoritative Data & Verification Reference Notice */}
      {sources.length > 0 && (
        <section className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-stone-900">
              Authoritative Indian Tourism References & Data Integrity Policy
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              Opening hours, monument entry fees, permit requirements, and live operator availability change seasonally
              and are never fabricated—always confirm directly with the official portals or verified hosts below.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 border border-stone-200 rounded-xl hover:border-[#134E3A] transition-colors space-y-1.5"
              >
                <p className="text-sm font-semibold text-stone-900 flex items-center justify-between gap-2">
                  <span>{src.name}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#134E3A] shrink-0" />
                </p>
                <p className="text-xs text-stone-600 leading-relaxed">{src.scope}</p>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
