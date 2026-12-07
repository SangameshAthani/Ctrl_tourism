import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, Printer, Sparkles, Star } from 'lucide-react';
import { api } from '../services/api';
import type { Destination } from '../types';
import { ResilientImage } from '../components/ResilientImage';
import { IndiaPlaceInput } from '../components/IndiaPlaceInput';
import { LiveGroundingExplorer } from '../components/LiveGroundingExplorer';
import { ExploreAroundYou } from '../components/ExploreAroundYou';

const INTEREST_OPTIONS = [
  'Heritage Temples & Forts',
  'Tea & Coffee Estates',
  'Traditional Cuisine',
  'Handicraft Workshops',
  'Coastal & River Trails',
  'Himalayan & Wildlife Treks',
];

const QUICK_DESTS = ['Jaipur', 'Varanasi', 'Leh-Ladakh', 'Munnar', 'Coorg', 'Hampi', 'Shillong', 'Udaipur'];

interface ItineraryDay {
  dayNumber: number;
  title: string;
  morning: string;
  afternoon: string;
  evening: string;
  estimatedDayCostInr: number;
}

interface ItineraryResponse {
  summary: string;
  days: ItineraryDay[];
  expenseBreakdown: {
    accommodationInr: number;
    guidesAndActivitiesInr: number;
    localCuisineInr: number;
    localTransportInr: number;
    totalEstimatedInr: number;
  };
  localTip: string;
  matchedListings?: Array<{
    id: number;
    title: string;
    listing_type: string;
    location: string;
    price_per_unit: number;
    price_unit: string;
    rating_avg: number;
  }>;
}

interface RecommendedListing {
  id: number;
  title: string;
  category_label: string;
  location: string;
  price_per_unit: number;
  price_unit: string;
  rating_avg: number;
  images: string[];
  matchReason: string;
}

export function SmartPlannerPage() {
  const [searchParams] = useSearchParams();

  const [originLocation, setOriginLocation] = useState(searchParams.get('origin') || '');
  const [destination, setDestination] = useState(searchParams.get('destination') || 'Jaipur');
  const [availableDestinations, setAvailableDestinations] = useState<Destination[]>([]);
  const [locating, setLocating] = useState(false);

  const [startDate, setStartDate] = useState('2026-12-10');
  const [endDate, setEndDate] = useState('2026-12-12');
  const [budgetInr, setBudgetInr] = useState(18000);
  const [travelers, setTravelers] = useState(2);
  const [interests, setInterests] = useState<string[]>(['Heritage Temples & Forts', 'Traditional Cuisine']);

  const [generating, setGenerating] = useState(false);
  const [itinerary, setItinerary] = useState<ItineraryResponse | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendedListing[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const destParam = searchParams.get('destination');
    const originParam = searchParams.get('origin');
    if (destParam) setDestination(destParam);
    if (originParam) setOriginLocation(originParam);
  }, [searchParams]);

  const loadRecommendations = async (selInterests = interests, loc = destination) => {
    try {
      const { data } = await api.post('/ai/recommendations', {
        interests: selInterests,
        budgetMax: Math.max(2500, Math.round(budgetInr / 2)),
        location: loc,
      });
      setRecommendations(data.items || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadRecommendations();
    api
      .get('/destinations')
      .then((res) => setAvailableDestinations(res.data || []))
      .catch(() => {});
  }, []);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        setOriginLocation(`GPS (${lat}, ${lng})`);
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const toggleInterest = (item: string) => {
    setInterests((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) {
      setError('Please enter your destination anywhere in India.');
      return;
    }
    setGenerating(true);
    setError('');
    try {
      const { data } = await api.post('/ai/itinerary', {
        originLocation: originLocation.trim(),
        destination: destination.trim(),
        startDate,
        endDate,
        budgetInr,
        travelers,
        interests: interests.length ? interests : ['Heritage Temples & Forts'],
      });
      setItinerary(data);
      await loadRecommendations(interests, destination.trim());
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          'Unable to generate itinerary right now.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const quickList =
    availableDestinations.length > 0 ? availableDestinations.slice(0, 8).map((d) => d.name) : QUICK_DESTS;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
      <div className="max-w-3xl space-y-2">
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-stone-900 text-balance">
          Smart All-India Travel Planner & Picks
        </h1>
        <p className="text-sm sm:text-base text-stone-600">
          Choose any starting point and any town, city, or heritage valley across India to generate a realistic day-by-day
          schedule paired with local stays and transparent INR expenses.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 space-y-5"
        >
          <div>
            <label htmlFor="plan-origin" className="block text-xs font-semibold text-stone-700 mb-1">
              Your Starting Location (optional)
            </label>
            <IndiaPlaceInput
              id="plan-origin"
              icon="nav"
              value={originLocation}
              onChange={setOriginLocation}
              onSelectPlace={(p) => setOriginLocation(p.name)}
              onUseGps={handleUseMyLocation}
              locating={locating}
              placeholder="e.g. Delhi, Mumbai, Bengaluru, Kolkata…"
            />
          </div>

          <div>
            <label htmlFor="plan-dest" className="block text-xs font-semibold text-stone-700 mb-1">
              Destination Anywhere in India
            </label>
            <IndiaPlaceInput
              id="plan-dest"
              icon="pin"
              required
              value={destination}
              onChange={setDestination}
              onSelectPlace={(p) => setDestination(p.name)}
              placeholder="Jaipur, Leh, Varanasi, Munnar, Coorg…"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickList.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setDestination(name)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                    destination.toLowerCase() === name.toLowerCase()
                      ? 'bg-[#134E3A] text-white border-[#134E3A]'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-start" className="block text-xs font-semibold text-stone-700 mb-1">
                Start Date
              </label>
              <input
                id="plan-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="plan-end" className="block text-xs font-semibold text-stone-700 mb-1">
                End Date
              </label>
              <input
                id="plan-end"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-budget" className="block text-xs font-semibold text-stone-700 mb-1">
                Total Budget (₹ INR)
              </label>
              <input
                id="plan-budget"
                type="number"
                min={3000}
                step={500}
                value={budgetInr}
                onChange={(e) => setBudgetInr(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="plan-travelers" className="block text-xs font-semibold text-stone-700 mb-1">
                Travellers
              </label>
              <input
                id="plan-travelers"
                type="number"
                min={1}
                max={15}
                value={travelers}
                onChange={(e) => setTravelers(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-stone-700 mb-2">Travel Interests</p>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((item) => {
                const active = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      active
                        ? 'bg-[#134E3A] text-white border-[#134E3A]'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="text-xs text-red-700 font-medium">{error}</p>}

          <button
            type="submit"
            disabled={generating}
            className="w-full py-3 px-4 bg-[#134E3A] hover:bg-[#0F3D2E] disabled:opacity-60 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <Compass className="w-4 h-4" />
            {generating ? 'Building Itinerary…' : 'Generate Smart Itinerary'}
          </button>
        </form>

        {/* Output */}
        <div className="lg:col-span-7 space-y-6">
          {!itinerary ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[#134E3A] mx-auto opacity-80" />
              <h2 className="text-lg font-semibold text-stone-900">Ready to Plan Your Journey Across India</h2>
              <p className="text-sm text-stone-600 max-w-md mx-auto">
                Enter your starting city and destination on the left to build a day-by-day schedule linked to verified
                local stays and guides.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="font-editorial text-2xl font-semibold text-stone-900">
                    Your {originLocation.trim() ? `${originLocation.trim()} → ` : ''}{destination} Travel Plan
                  </h2>
                  <div className="flex items-center gap-2 no-print">
                    <Link
                      to={`/explore?type=live&destination=${encodeURIComponent(destination)}`}
                      className="px-3 py-1.5 text-xs font-semibold border border-stone-300 text-stone-700 rounded-lg hover:bg-stone-50"
                    >
                      Live Landmarks
                    </Link>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-stone-300 text-stone-700 rounded-lg hover:bg-stone-50"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                  </div>
                </div>
                <p className="text-sm text-stone-700 leading-relaxed">{itinerary.summary}</p>
                {itinerary.localTip && (
                  <p className="text-xs text-[#134E3A] bg-[#F1F7F4] border border-emerald-200 rounded-lg p-3">
                    Local tip: {itinerary.localTip}
                  </p>
                )}
              </div>

              {/* Day-by-Day */}
              <div className="space-y-4">
                {itinerary.days.map((day) => (
                  <div key={day.dayNumber} className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between gap-4 border-b border-stone-100 pb-2">
                      <h3 className="text-base font-semibold text-stone-900">
                        Day {day.dayNumber}: {day.title}
                      </h3>
                      <span className="text-xs font-semibold text-[#134E3A] tabular-nums">
                        Est. ₹{Number(day.estimatedDayCostInr || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm text-stone-700">
                      <div>
                        <p className="font-semibold text-stone-900 mb-1">Morning</p>
                        <p className="leading-relaxed">{day.morning}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-stone-900 mb-1">Afternoon</p>
                        <p className="leading-relaxed">{day.afternoon}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-stone-900 mb-1">Evening</p>
                        <p className="leading-relaxed">{day.evening}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Expense Breakdown */}
              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                <h3 className="text-base font-semibold text-stone-900">Estimated Expense Breakdown (INR)</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-stone-500">Accommodation</p>
                    <p className="font-semibold text-stone-900 tabular-nums">
                      ₹{Number(itinerary.expenseBreakdown.accommodationInr).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-stone-500">Guides & Workshops</p>
                    <p className="font-semibold text-stone-900 tabular-nums">
                      ₹{Number(itinerary.expenseBreakdown.guidesAndActivitiesInr).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-stone-500">Local Cuisine</p>
                    <p className="font-semibold text-stone-900 tabular-nums">
                      ₹{Number(itinerary.expenseBreakdown.localCuisineInr).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-stone-500">Total Estimated</p>
                    <p className="font-bold text-[#134E3A] tabular-nums">
                      ₹{Number(itinerary.expenseBreakdown.totalEstimatedInr).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Matched Bookable Listings */}
              {itinerary.matchedListings && itinerary.matchedListings.length > 0 && (
                <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-base font-semibold text-stone-900">Book Recommended Stays & Guides</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {itinerary.matchedListings.map((ml) => (
                      <Link
                        key={ml.id}
                        to={`/listings/${ml.id}`}
                        className="p-3 border border-stone-200 rounded-lg hover:border-[#134E3A] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-stone-500">{ml.location} · {ml.listing_type}</p>
                          <p className="text-sm font-semibold text-stone-900 truncate">{ml.title}</p>
                        </div>
                        <span className="text-xs font-semibold text-[#134E3A] tabular-nums shrink-0">
                          ₹{ml.price_per_unit.toLocaleString('en-IN')}/{ml.price_unit}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Personalized AI Recommendations */}
      <section className="space-y-6 pt-6 border-t border-stone-200">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-stone-900">
            Recommended Experiences Across India
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Matched dynamically from your selected destination, interests, budget, and booking history.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {recommendations.map((rec) => (
            <Link
              key={rec.id}
              to={`/listings/${rec.id}`}
              className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-all"
            >
              <div className="aspect-[4/3] bg-stone-100">
                <ResilientImage src={rec.images?.[0]} alt={rec.title} />
              </div>
              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-stone-500">
                    <span>{rec.location}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-stone-800 tabular-nums">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {Number(rec.rating_avg).toFixed(1)}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-stone-900 line-clamp-2">{rec.title}</h3>
                  <p className="text-xs text-stone-600 line-clamp-2">{rec.matchReason}</p>
                </div>
                <p className="text-xs font-bold text-[#134E3A] pt-2 border-t border-stone-100 tabular-nums">
                  ₹{Number(rec.price_per_unit).toLocaleString('en-IN')} / {rec.price_unit}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <div className="pt-4 border-t border-stone-200">
        <ExploreAroundYou initialDestination={destination || 'Jaipur'} defaultRadiusKm={25} compact />
      </div>

      <LiveGroundingExplorer defaultDestination={destination || 'Jaipur'} />
    </div>
  );
}
