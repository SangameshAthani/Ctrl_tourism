import { useState } from 'react';
import { ExternalLink, Globe, MapPin, Navigation, Search } from 'lucide-react';
import { api } from '../services/api';

interface SearchResult {
  answer: string;
  webSearchQueries?: string[];
  sources: Array<{ title: string; uri: string }>;
}

interface MapsResult {
  answer: string;
  places: Array<{ title: string; uri: string; placeId?: string; reviewSnippets?: string[] }>;
}

interface LiveGroundingExplorerProps {
  defaultDestination?: string;
}

export function LiveGroundingExplorer({ defaultDestination = 'Jaipur' }: LiveGroundingExplorerProps) {
  const [mode, setMode] = useState<'search' | 'maps'>('search');
  const [destination, setDestination] = useState(defaultDestination);
  const [query, setQuery] = useState('Best seasonal weather, local festivals & verified travel tips');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [mapsResult, setMapsResult] = useState<MapsResult | null>(null);

  const captureGps = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleRunGrounding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setErrorMsg('');

    try {
      if (mode === 'search') {
        const { data } = await api.post('/ai/search-insights', {
          destination: destination.trim() || 'India',
          query: query.trim(),
        });
        setSearchResult(data);
      } else {
        const { data } = await api.post('/ai/maps-insights', {
          destination: destination.trim() || 'India',
          query: query.trim(),
          ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
        });
        setMapsResult(data);
      }
    } catch (err: unknown) {
      const apiErr = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setErrorMsg(apiErr || 'Unable to retrieve live grounded results right now.');
    } finally {
      setLoading(false);
    }
  };

  const quickPresets =
    mode === 'search'
      ? [
          'Upcoming local cultural festivals & weather forecast',
          'Best rail, bus & road routes and entry permit rules',
          'Authentic community crafts and seasonal food specialties',
        ]
      : [
          'Top-rated heritage landmarks & traditional breakfast spots nearby',
          'Scenic sunset viewpoints & artisan workshops within 10 km',
          'Quiet family-friendly cafes and local handloom markets',
        ];

  return (
    <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-stone-900">
            Live Web Search & Google Maps Grounding
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Query live seasonal travel advisories, local festivals, or Google Maps verified nearby places with real citations.
          </p>
        </div>

        {/* Mode Switch */}
        <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => {
              setMode('search');
              setQuery('Best seasonal weather, local festivals & verified travel tips');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              mode === 'search' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-[#134E3A]" />
            Google Search Live
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('maps');
              setQuery('Top-rated heritage landmarks & traditional breakfast spots nearby');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              mode === 'maps' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-[#7C5438]" />
            Google Maps Nearby
          </button>
        </div>
      </div>

      <form onSubmit={handleRunGrounding} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-3">
          <label htmlFor="grounding-dest" className="block text-xs font-semibold text-stone-700 mb-1">
            Indian City / Region
          </label>
          <input
            id="grounding-dest"
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Hampi, Jaipur, Munnar…"
            className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
          />
        </div>

        <div className={mode === 'maps' ? 'md:col-span-5' : 'md:col-span-7'}>
          <label htmlFor="grounding-query" className="block text-xs font-semibold text-stone-700 mb-1">
            {mode === 'search' ? 'Live Web Travel Question' : 'Nearby Places / Cuisine / Sightseeing Request'}
          </label>
          <input
            id="grounding-query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about seasonal conditions, festivals, or nearby places…"
            className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
          />
        </div>

        {mode === 'maps' && (
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={captureGps}
              disabled={locating}
              className={`w-full py-2.5 px-3 text-xs font-semibold border rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors ${
                coords
                  ? 'border-[#134E3A] bg-[#F1F7F4] text-[#134E3A]'
                  : 'border-stone-300 text-stone-700 hover:bg-stone-50'
              }`}
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" />
              {locating ? 'Locating…' : coords ? 'GPS Attached' : 'Attach GPS'}
            </button>
          </div>
        )}

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-[#134E3A] hover:bg-[#0F3D2E] disabled:opacity-60 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Checking…' : 'Ask Live'}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-2">
        {quickPresets.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setQuery(preset)}
            className="px-2.5 py-1 text-[11px] font-medium bg-stone-50 hover:bg-stone-100 text-stone-700 border border-stone-200 rounded-md"
          >
            {preset}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 text-xs sm:text-sm">
          {errorMsg}
        </div>
      )}

      {/* Search Grounded Output */}
      {mode === 'search' && searchResult && (
        <div className="bg-[#FAFBF9] border border-stone-200 rounded-xl p-5 space-y-4">
          <div className="text-sm text-stone-800 whitespace-pre-line leading-relaxed">{searchResult.answer}</div>
          {searchResult.sources.length > 0 && (
            <div className="pt-3 border-t border-stone-200 space-y-2">
              <p className="text-xs font-semibold text-stone-600">Verified Web Grounding Sources:</p>
              <div className="flex flex-wrap gap-2">
                {searchResult.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-stone-200 hover:border-[#134E3A] rounded-lg text-[#134E3A]"
                  >
                    <span className="truncate max-w-[220px]">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Maps Grounded Output */}
      {mode === 'maps' && mapsResult && (
        <div className="bg-[#FAFBF9] border border-stone-200 rounded-xl p-5 space-y-5">
          <div className="text-sm text-stone-800 whitespace-pre-line leading-relaxed">{mapsResult.answer}</div>
          {mapsResult.places.length > 0 && (
            <div className="pt-3 border-t border-stone-200 space-y-3">
              <p className="text-xs font-semibold text-stone-600">Google Maps Places & Visitor Reviews:</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {mapsResult.places.map((pl) => (
                  <div key={pl.uri} className="bg-white border border-stone-200 rounded-xl p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-stone-900">{pl.title}</h3>
                      <a
                        href={pl.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D5B79] hover:underline shrink-0"
                      >
                        Maps
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    {pl.reviewSnippets && pl.reviewSnippets.length > 0 && (
                      <ul className="space-y-1 text-xs text-stone-600">
                        {pl.reviewSnippets.map((snip, idx) => (
                          <li key={idx} className="italic line-clamp-2">
                            “{snip}”
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
