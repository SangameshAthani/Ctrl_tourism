import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Box, Calendar, Compass, ShieldCheck, Star, Users } from 'lucide-react';
import { api } from '../services/api';
import type { Destination, Listing } from '../types';
import { ResilientImage } from '../components/ResilientImage';
import { ListingCard } from '../components/ListingCard';
import { IndiaPlaceInput } from '../components/IndiaPlaceInput';
import { ExploreAroundYou } from '../components/ExploreAroundYou';
import { useI18n } from '../context/I18nContext';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';

const CULTURAL_THEMES = [
  {
    title: 'Traditional Food & Culinary Trails',
    desc: 'Kodava family kitchens, Kashi sattvic thalis, and coastal banana-leaf feasts.',
    query: 'Kitchen',
  },
  {
    title: 'Handicraft Workshops',
    desc: 'Sanganer indigo block printing, Channapatna woodturning, and Mysuru silk looms.',
    query: 'Workshop',
  },
  {
    title: 'Heritage Walks',
    desc: 'ASI-guided Hampi stone chariots, Fontainhas Latin lanes, and Banarasi silk alleys.',
    query: 'Walk',
  },
  {
    title: 'Village Tourism',
    desc: 'Kuttanad backwater canoes, Raghurajpur painters village, and estate harvests.',
    query: 'Village',
  },
  {
    title: 'Traditional Dance & Music',
    desc: 'Yakshagana backstage artistry, Odissi rhythm, and regional folk evenings.',
    query: 'Dance',
  },
  {
    title: 'Local Cooking Classes',
    desc: 'Bean-to-cup estate coffee roasting and Malabar spice-kitchen sessions.',
    query: 'Cooking',
  },
];

const REGION_TABS = [
  { id: 'all', label: 'All India' },
  {
    id: 'north',
    label: 'North & Himalayas',
    regions: ['Rajasthan', 'Uttar Pradesh', 'Uttarakhand', 'Ladakh', 'Himachal Pradesh'],
  },
  {
    id: 'south',
    label: 'South & Coast',
    regions: ['Western Ghats', 'Tungabhadra Basin', 'Malnad Hills', 'Old Mysore Heritage', 'Karavali Coast', 'Tulu Nadu Coast', 'Chalukyan Heartland', 'Kerala', 'Goa', 'Puducherry'],
  },
  {
    id: 'east',
    label: 'East & Central',
    regions: ['West Bengal', 'Meghalaya', 'Odisha', 'Madhya Pradesh'],
  },
];

const QUICK_INDIA_PLACES = ['Jaipur', 'Varanasi', 'Leh-Ladakh', 'Munnar', 'Coorg', 'Shillong'];

const TESTIMONIALS = [
  {
    name: 'Ananya Rao',
    role: 'Product Designer, Bengaluru',
    quote:
      'Instead of an isolated resort, we stayed on a Galibeedu coffee estate, roasted beans with the host family, and booked a certified Hampi guide—all with verified availability in minutes.',
    stay: 'Silver Mist Kodava Heritage Homestay',
  },
  {
    name: 'Karthik Kulkarni',
    role: 'Architectural Photographer, Pune',
    quote:
      'Discovering sunrise ghat walks in Varanasi and real-time landmarks right beside bookable local guides made planning our multi-state India trip seamless.',
    stay: 'Varanasi Dawn Ghats & Banarasi Silk Walk',
  },
  {
    name: 'Priya Deshmukh',
    role: 'Textile Researcher, Mumbai',
    quote:
      'Both the Sanganer indigo studio in Jaipur and Channapatna woodturning atelier in Mysuru connected us directly with master artisans with zero middleman markups.',
    stay: 'Sanganer Indigo & Block-Print Studio',
  },
];

export function HomePage() {
  const { t } = useI18n();
  const navigate = useNavigate();

  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [homestays, setHomestays] = useState<Listing[]>([]);
  const [guides, setGuides] = useState<Listing[]>([]);
  const [cultural, setCultural] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [regionTab, setRegionTab] = useState('all');

  const [userLocation, setUserLocation] = useState('');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [searchDest, setSearchDest] = useState('');
  const [checkIn, setCheckIn] = useState('2026-12-05');
  const [checkOut, setCheckOut] = useState('2026-12-07');
  const [guests, setGuests] = useState(2);

  const fetchHomepageData = useCallback(async () => {
    try {
      const [destRes, homeRes, guideRes, cultRes] = await Promise.all([
        api.get('/destinations'),
        api.get('/listings?type=homestay&limit=3'),
        api.get('/listings?type=guide&limit=3'),
        api.get('/listings?type=cultural&limit=3'),
      ]);
      setDestinations(destRes.data || []);
      setHomestays(homeRes.data?.items || []);
      setGuides(guideRes.data?.items || []);
      setCultural(cultRes.data?.items || []);
    } catch {
      // Keep UI functional even if a background poll fails
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHomepageData();
  }, [fetchHomepageData]);

  useRealtimeEvents(['listing_changed', 'destination_changed', 'review_changed'], () => {
    fetchHomepageData();
  });

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setUserCoords({ lat, lng });
        setUserLocation(`GPS (${lat}, ${lng})`);
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchDest.trim()) params.set('destination', searchDest.trim());
    if (userLocation.trim() && !userLocation.startsWith('GPS')) params.set('origin', userLocation.trim());
    if (userCoords) {
      params.set('lat', String(userCoords.lat));
      params.set('lng', String(userCoords.lng));
      if (!searchDest.trim()) params.set('sort', 'nearest');
    }
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    if (guests) params.set('guests', String(guests));
    navigate(`/explore?${params.toString()}`);
  };

  const activeRegionObj = REGION_TABS.find((r) => r.id === regionTab);
  const visibleDestinations =
    regionTab === 'all' || !activeRegionObj?.regions
      ? destinations.slice(0, 6)
      : destinations.filter((d) => activeRegionObj.regions!.includes(d.region)).slice(0, 6);

  return (
    <div className="space-y-20 pb-8">
      {/* HERO SECTION */}
      <section className="relative min-h-[560px] lg:min-h-[620px] flex items-end bg-[#0F241D]">
        <div className="absolute inset-0 overflow-hidden">
          <ResilientImage
            src="/src/assets/images/hero_coorg_hills_1794641349443.jpg"
            alt="Misty Indian highland coffee hills and heritage community homestay veranda"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25" />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs sm:text-sm font-medium text-emerald-200 tracking-wide">
              All-India Community Tourism · Verified Stays, Guides & Live Landmarks
            </p>
            <h1 className="font-editorial text-3xl sm:text-5xl lg:text-[3.5rem] font-semibold text-white leading-[1.12] text-balance">
              {t('heroTitle')}
            </h1>
            <p className="text-base sm:text-lg text-stone-200 max-w-2xl leading-relaxed">
              {t('heroSubtitle')}
            </p>
          </div>

          {/* Search Bar */}
          <form
            onSubmit={handleHeroSearch}
            className="bg-white rounded-xl p-3 sm:p-4 shadow-lg border border-stone-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
          >
            <div className="lg:col-span-3">
              <label htmlFor="hero-origin" className="block text-xs font-semibold text-stone-600 mb-1">
                {t('yourLocation')}
              </label>
              <IndiaPlaceInput
                id="hero-origin"
                icon="nav"
                value={userLocation}
                onChange={(val) => {
                  setUserLocation(val);
                  if (userCoords) setUserCoords(null);
                }}
                onSelectPlace={(place) => {
                  setUserLocation(place.name);
                  setUserCoords({ lat: place.lat, lng: place.lng });
                }}
                onUseGps={handleUseMyLocation}
                locating={locating}
                placeholder={t('searchLocation')}
              />
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="hero-dest" className="block text-xs font-semibold text-stone-600 mb-1">
                {t('destinationLabel')}
              </label>
              <IndiaPlaceInput
                id="hero-dest"
                icon="pin"
                value={searchDest}
                onChange={setSearchDest}
                onSelectPlace={(place) => setSearchDest(place.name)}
                placeholder={t('searchDestination')}
              />
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="hero-checkin" className="block text-xs font-semibold text-stone-600 mb-1">
                {t('checkIn')}
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="hero-checkin"
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full pl-9 pr-2 py-2.5 text-sm border border-stone-300 rounded-lg text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="hero-checkout" className="block text-xs font-semibold text-stone-600 mb-1">
                {t('checkOut')}
              </label>
              <input
                id="hero-checkout"
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
              />
            </div>

            <div className="lg:col-span-2 flex gap-2 items-end">
              <div className="w-20 shrink-0">
                <label htmlFor="hero-guests" className="block text-xs font-semibold text-stone-600 mb-1">
                  {t('guests')}
                </label>
                <div className="relative">
                  <Users className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="hero-guests"
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full pl-8 pr-2 py-2.5 text-sm border border-stone-300 rounded-lg text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
                  >
                    {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="flex-1 py-2.5 px-4 bg-[#134E3A] hover:bg-[#0F3D2E] text-white text-sm font-semibold rounded-lg transition-colors min-h-[42px] whitespace-nowrap"
              >
                {t('exploreNow')}
              </button>
            </div>
          </form>

          {/* Pan-India Popular Quick Links */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-200">
            <span className="text-stone-300 font-medium mr-1">Popular across India:</span>
            {QUICK_INDIA_PLACES.map((place) => (
              <Link
                key={place}
                to={`/explore?destination=${encodeURIComponent(place)}`}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium border border-white/15 transition-colors whitespace-nowrap"
              >
                {place}
              </Link>
            ))}
            <Link
              to="/states"
              className="px-3 py-1.5 rounded-lg bg-emerald-400/20 hover:bg-emerald-400/30 text-emerald-100 font-medium border border-emerald-300/30 transition-colors whitespace-nowrap"
            >
              28 States & 8 UTs Directory
            </Link>
            <Link
              to="/heritage-3d"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 font-medium border border-amber-300/30 transition-colors whitespace-nowrap"
            >
              <Box className="w-3.5 h-3.5" />
              3D Heritage Explorer
            </Link>
          </div>
        </div>
      </section>

      {/* EXPLORE AROUND YOU — SMART NEARBY TOURISM DISCOVERY ENGINE */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ExploreAroundYou
          initialDestination={searchDest.trim() || 'Hampi'}
          initialLat={userCoords?.lat}
          initialLng={userCoords?.lng}
          defaultRadiusKm={25}
        />
      </div>

      {/* FEATURED DESTINATIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-stone-900">
              {t('featuredDestinations')}
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              From Himalayan villages and Rajasthan havelis to Western Ghats coffee valleys and backwaters.
            </p>
          </div>
          <Link
            to="/explore?type=destination"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#134E3A] hover:underline whitespace-nowrap"
          >
            View all {destinations.length || ''} destinations <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Interactive Region Filter Segmented Control */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-stone-100 rounded-lg w-fit">
          {REGION_TABS.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => setRegionTab(rt.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                regionTab === rt.id ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-xl bg-stone-200/70 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleDestinations.map((dest) => (
              <article
                key={dest.id}
                className="group bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-all duration-200 hover:-translate-y-0.5"
              >
                <Link to={`/destinations/${dest.slug}`} className="aspect-[4/3] bg-stone-100 overflow-hidden block">
                  <ResilientImage
                    src={dest.image_url}
                    alt={dest.name}
                    fallbackLabel={dest.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </Link>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span>
                        {dest.district} · {dest.region}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-stone-800 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        {dest.rating_avg.toFixed(1)}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-stone-900">{dest.name}</h3>
                    <p className="text-sm text-stone-600 line-clamp-2">{dest.tagline}</p>
                  </div>
                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-xs text-stone-500 tabular-nums">
                      {dest.listingsCount || 0} local listings
                    </span>
                    <Link
                      to={`/destinations/${dest.slug}`}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#134E3A] rounded-lg hover:bg-[#0F3D2E] transition-colors"
                    >
                      {t('explore')}
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* POPULAR HOMESTAYS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-stone-900">
              {t('popularHomestays')}
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Community-hosted heritage havelis, Himalayan mud-brick homes, tea bungalows, and estate cottages.
            </p>
          </div>
          <Link
            to="/explore?type=homestay"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#134E3A] hover:underline whitespace-nowrap"
          >
            Browse all homestays <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {homestays.map((item) => (
            <ListingCard key={item.id} listing={item} />
          ))}
        </div>
      </section>

      {/* LOCAL TOUR GUIDES */}
      <section className="bg-[#F3F6F4] border-y border-stone-200/80 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 pb-4">
            <div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-stone-900">
                {t('localTourGuides')}
              </h2>
              <p className="text-sm text-stone-600 mt-1">
                Verified regional historians, river storytellers, and mountain naturalists fluent across Indian languages.
              </p>
            </div>
            <Link
              to="/explore?type=guide"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#134E3A] hover:underline whitespace-nowrap"
            >
              Meet all tour guides <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {guides.map((guide) => (
              <ListingCard key={guide.id} listing={guide} />
            ))}
          </div>
        </div>
      </section>

      {/* CULTURAL EXPERIENCES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-stone-900">
              {t('culturalExperiences')}
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Living Indian traditions hosted directly by artisan guilds, weavers, village cooperatives, and heritage kitchens.
            </p>
          </div>
          <Link
            to="/explore?type=cultural"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#134E3A] hover:underline whitespace-nowrap"
          >
            All cultural workshops <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {CULTURAL_THEMES.map((theme, idx) => (
            <Link
              key={theme.title}
              to={`/explore?type=cultural&q=${encodeURIComponent(theme.query)}`}
              className="bg-white border border-stone-200 rounded-xl p-5 hover:border-[#134E3A] transition-colors"
            >
              <p className="text-xs font-mono text-[#7C5438] mb-1.5">0{idx + 1}.</p>
              <h3 className="text-base font-semibold text-stone-900">{theme.title}</h3>
              <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">{theme.desc}</p>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cultural.map((item) => (
            <ListingCard key={item.id} listing={item} />
          ))}
        </div>
      </section>

      {/* WHY CHOOSE US + TESTIMONIALS (Claim-to-Proof Adjacency) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="bg-[#0F241D] text-white rounded-2xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-balance">
              {t('whyChooseUs')}
            </h2>
            <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
              Every rupee booked flows directly to verified homestay families, regional guides, and local craft
              collectives—backed by real-time availability locks, live attraction mapping, and instant receipts.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/planner"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#0F241D] text-sm font-semibold rounded-lg hover:bg-stone-100 transition-colors"
              >
                <Compass className="w-4 h-4" />
                Open AI Travel Planner
              </Link>
              <Link
                to="/heritage-3d"
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-amber-300/50 text-amber-100 text-sm font-semibold rounded-lg hover:bg-white/10 transition-colors"
              >
                <Box className="w-4 h-4" />
                Explore 3D Heritage
              </Link>
              <Link
                to="/auth?tab=register"
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-emerald-400/50 text-emerald-100 text-sm font-semibold rounded-lg hover:bg-white/10 transition-colors"
              >
                Register Local Business
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { title: 'Support Local Businesses', desc: 'Zero intermediary markups; direct bookings for Indian families & guilds.' },
              { title: 'Verified Service Providers', desc: 'License & identity documents reviewed by portal administrators.' },
              { title: 'Secure Booking & Refunds', desc: 'Server-validated availability prevents double bookings; Razorpay checkout.' },
              { title: 'Real-Time India Discovery', desc: 'Live landmark search, interactive GPS maps, and smart INR itineraries.' },
            ].map((item) => (
              <div key={item.title} className="bg-[#163329] border border-emerald-800/60 rounded-xl p-5 space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{item.title}</span>
                </div>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-stone-900">{t('testimonials')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((item) => (
              <blockquote key={item.name} className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between gap-4">
                <p className="text-sm text-stone-700 leading-relaxed">“{item.quote}”</p>
                <footer className="pt-4 border-t border-stone-100">
                  <p className="text-sm font-semibold text-stone-900">{item.name}</p>
                  <p className="text-xs text-stone-500">{item.role}</p>
                  <p className="text-xs text-[#134E3A] font-medium mt-1">{item.stay}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
