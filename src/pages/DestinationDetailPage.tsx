import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Calendar, Heart, MapPin, Star, Compass } from 'lucide-react';
import { api } from '../services/api';
import type { Destination, Listing } from '../types';
import { ResilientImage } from '../components/ResilientImage';
import { ListingCard } from '../components/ListingCard';
import { TourismMap } from '../components/TourismMap';
import { ExploreAroundYou } from '../components/ExploreAroundYou';
import { useAuth } from '../context/AuthContext';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';

export function DestinationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [destination, setDestination] = useState<(Destination & { listings: Listing[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);

  const loadDestination = useCallback(() => {
    api
      .get(`/destinations/${id}`)
      .then((res) => setDestination(res.data))
      .catch(() => setDestination(null))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    setLoading(true);
    loadDestination();
  }, [loadDestination]);

  useRealtimeEvents(['destination_changed', 'listing_changed', 'review_changed'], () => {
    loadDestination();
  });

  useEffect(() => {
    if (user && destination) {
      api
        .get('/favorites')
        .then((res) => {
          const favs = (res.data?.destinations || []) as Destination[];
          setIsFavorite(favs.some((d) => d.id === destination.id));
        })
        .catch(() => {});
    }
  }, [user, destination]);

  const toggleFav = async () => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (!destination) return;
    const res = await api.post('/favorites/toggle', { destinationId: destination.id });
    setIsFavorite(Boolean(res.data?.saved));
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-6">
        <div className="h-80 bg-stone-200/70 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!destination) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-editorial text-2xl font-semibold text-stone-900">Destination not found</h1>
        <Link to="/explore?type=destination" className="text-sm font-semibold text-[#134E3A] underline">
          Return to Destinations
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Hero Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-stone-200 min-h-[320px]">
          <ResilientImage
            src={destination.image_url}
            alt={destination.name}
            fallbackLabel={destination.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-stone-500">
              <span>
                {destination.district} · {destination.region}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-stone-900 tabular-nums">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                {destination.rating_avg.toFixed(1)} ({destination.review_count} reviews)
              </span>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-stone-900">{destination.name}</h1>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">{destination.description}</p>

            <div className="pt-2 space-y-2 text-sm">
              <p className="flex items-center gap-2 text-stone-700">
                <Calendar className="w-4 h-4 text-[#134E3A]" />
                <span>Best season: {destination.best_season}</span>
              </p>
              <p className="flex items-center gap-2 text-stone-700">
                <MapPin className="w-4 h-4 text-[#134E3A]" />
                <span className="font-mono text-xs tabular-nums">
                  {destination.lat.toFixed(4)}° N, {destination.lng.toFixed(4)}° E
                </span>
              </p>
            </div>

            {destination.highlights?.length > 0 && (
              <div className="pt-2">
                <p className="text-xs font-semibold text-stone-500 mb-1.5">Key Attractions</p>
                <p className="text-sm text-stone-800 leading-relaxed">{destination.highlights.join(' · ')}</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-stone-100">
            <button
              type="button"
              onClick={toggleFav}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors ${
                isFavorite
                  ? 'border-[#134E3A] bg-[#F1F7F4] text-[#134E3A]'
                  : 'border-stone-300 text-stone-700 hover:bg-stone-50'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[#134E3A] text-[#134E3A]' : ''}`} />
              {isFavorite ? 'Saved Destination' : 'Save Destination'}
            </button>

            <Link
              to={`/planner?destination=${encodeURIComponent(destination.name)}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E]"
            >
              <Compass className="w-4 h-4" />
              Plan Trip to {destination.name}
            </Link>

            <Link
              to={`/explore?type=live&destination=${encodeURIComponent(destination.name)}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-stone-300 text-stone-700 rounded-lg hover:bg-stone-50"
            >
              Live Landmarks Nearby
            </Link>
          </div>
        </div>
      </div>

      {/* Location Map */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl font-semibold text-stone-900">
            Nearby Homestays, Guides & Experiences Map
          </h2>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#1D5B79] hover:underline"
          >
            Get Directions to {destination.name}
          </a>
        </div>
        <TourismMap
          center={{ lat: destination.lat, lng: destination.lng }}
          zoom={10}
          heightClass="h-[380px]"
          onNavigate={(path) => navigate(path)}
          markers={destination.listings.map((l) => ({
            id: l.id,
            title: l.title,
            location: l.location,
            category: l.category_label,
            lat: l.lat,
            lng: l.lng,
            priceText: `₹${Number(l.price_per_unit).toLocaleString('en-IN')} / ${l.price_unit}`,
            linkTo: `/listings/${l.id}`,
          }))}
        />
      </section>

      {/* Listings in Destination */}
      <section className="space-y-6">
        <h2 className="font-editorial text-2xl font-semibold text-stone-900">
          Verified Local Services in {destination.name}
        </h2>
        {destination.listings.length === 0 ? (
          <p className="text-sm text-stone-600">No active listings in this destination yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {destination.listings.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </div>
        )}
      </section>

      {/* Automatic Nearby Attractions & Local Businesses Discovery */}
      <div className="pt-4 border-t border-stone-200">
        <ExploreAroundYou
          initialDestination={destination.name}
          initialLat={destination.lat}
          initialLng={destination.lng}
          defaultRadiusKm={25}
          compact
        />
      </div>
    </div>
  );
}
