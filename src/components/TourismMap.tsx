import { useEffect, useState, useCallback } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation, Clock, Star } from 'lucide-react';
import { api } from '../services/api';

export interface MapMarkerItem {
  id: number | string;
  title: string;
  subtitle?: string;
  location: string;
  lat: number;
  lng: number;
  category?: string;
  categoryKey?: string;
  priceText?: string;
  distanceText?: string;
  travelTimeText?: string;
  ratingText?: string;
  openingHours?: string;
  description?: string;
  linkTo?: string;
  externalUrl?: string;
  variant?: 'portal' | 'live' | 'center';
}

const CATEGORY_PIN_STYLE: Record<string, { bg: string; glyph: string }> = {
  center: { bg: '#991B1B', glyph: '★' },
  waterfall: { bg: '#0369A1', glyph: 'W' },
  lake_viewpoint: { bg: '#1D5B79', glyph: 'L' },
  fort_monument: { bg: '#7C5438', glyph: 'F' },
  temple_heritage: { bg: '#9A3412', glyph: 'T' },
  nature_park: { bg: '#134E3A', glyph: 'N' },
  adventure: { bg: '#15803D', glyph: 'A' },
  museum: { bg: '#6D28D9', glyph: 'M' },
  cultural: { bg: '#A16207', glyph: 'C' },
  restaurant: { bg: '#B45309', glyph: 'R' },
  homestay_hotel: { bg: '#0F766E', glyph: 'H' },
  tour_guide: { bg: '#1E40AF', glyph: 'G' },
  attraction: { bg: '#374151', glyph: 'P' },
};

function getPinAppearance(item: MapMarkerItem, isSelected: boolean) {
  if (item.variant === 'center') return CATEGORY_PIN_STYLE.center;
  if (isSelected) return { bg: '#111827', glyph: '•' };
  if (item.categoryKey && CATEGORY_PIN_STYLE[item.categoryKey]) {
    return CATEGORY_PIN_STYLE[item.categoryKey];
  }
  return item.variant === 'live' ? { bg: '#7C5438', glyph: '•' } : { bg: '#134E3A', glyph: '•' };
}

function MapCameraSync({ center, zoom }: { center: { lat: number; lng: number }; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center.lat, center.lng, zoom]);
  return null;
}

function MarkerWithInfo({
  item,
  isSelected,
  onSelect,
  onNavigate,
  onViewDetails,
}: {
  item: MapMarkerItem;
  isSelected: boolean;
  onSelect: (id: string | number) => void;
  onNavigate?: (link: string) => void;
  onViewDetails?: (item: MapMarkerItem) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  const handleClose = useCallback(() => setOpen(false), []);
  const pinStyle = getPinAppearance(item, isSelected);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: item.lat, lng: item.lng }}
        onClick={() => {
          onSelect(item.id);
          setOpen(true);
        }}
        title={item.title}
      >
        <Pin
          background={pinStyle.bg}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          glyph={pinStyle.glyph}
          scale={item.variant === 'center' ? 1.15 : 1}
        />
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={handleClose}>
          <div className="p-1 max-w-[250px] text-stone-900 space-y-1.5">
            <p className="text-[11px] font-medium text-stone-500">
              {item.category || item.location}
              {item.distanceText ? ` · ${item.distanceText}` : ''}
              {item.travelTimeText ? ` · ${item.travelTimeText}` : ''}
            </p>
            <h4 className="text-sm font-semibold leading-snug">{item.title}</h4>
            {item.ratingText && (
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-stone-800 tabular-nums">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                {item.ratingText}
              </p>
            )}
            {item.description && <p className="text-xs text-stone-600 line-clamp-2">{item.description}</p>}
            {item.openingHours && (
              <p className="text-[11px] text-stone-600 flex items-center gap-1">
                <Clock className="w-3 h-3 shrink-0" />
                <span className="truncate">{item.openingHours}</span>
              </p>
            )}
            {item.priceText && <p className="text-xs font-semibold text-[#134E3A] tabular-nums">{item.priceText}</p>}
            <div className="pt-1 flex flex-wrap items-center gap-3">
              {item.linkTo && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(item.linkTo!)}
                  className="text-xs font-semibold text-[#134E3A] hover:underline"
                >
                  View Listing
                </button>
              )}
              {!item.linkTo && onViewDetails && item.variant !== 'center' && (
                <button
                  type="button"
                  onClick={() => {
                    onViewDetails(item);
                    setOpen(false);
                  }}
                  className="text-xs font-semibold text-[#134E3A] hover:underline"
                >
                  View Details
                </button>
              )}
              {item.externalUrl && (
                <a
                  href={item.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#7C5438] hover:underline"
                >
                  Source
                </a>
              )}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[#1D5B79] hover:underline"
              >
                Directions
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface TourismMapProps {
  markers: MapMarkerItem[];
  center?: { lat: number; lng: number };
  zoom?: number;
  heightClass?: string;
  onNavigate?: (link: string) => void;
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  onViewDetails?: (item: MapMarkerItem) => void;
  showCategoryLegend?: boolean;
}

export function TourismMap({
  markers,
  center,
  zoom = 5,
  heightClass = 'h-[420px]',
  onNavigate,
  onMapClick,
  onViewDetails,
  showCategoryLegend = false,
}: TourismMapProps) {
  const [apiKey, setApiKey] = useState<string>(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '');
  const [selectedId, setSelectedId] = useState<string | number | null>(null);
  const [quotaReached, setQuotaReached] = useState(false);

  useEffect(() => {
    if (!apiKey) {
      api
        .get('/config/public')
        .then((res) => {
          if (res.data?.mapsApiKey) setApiKey(res.data.mapsApiKey);
        })
        .catch(() => {});
    }
  }, [apiKey]);

  useEffect(() => {
    const onQuota = () => setQuotaReached(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const mapCenter =
    center ||
    (markers.length > 0
      ? { lat: markers[0].lat, lng: markers[0].lng }
      : { lat: 21.1458, lng: 79.0882 });

  if (!apiKey || apiKey === 'MY_GOOGLE_MAPS_API_KEY' || quotaReached) {
    return (
      <div className={`w-full ${heightClass} rounded-xl border border-stone-200 bg-[#F3F6F4] p-5 flex flex-col justify-between overflow-y-auto`}>
        <div>
          <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-3 mb-4">
            <div>
              <h4 className="text-sm font-semibold text-stone-900">India Location & Real-Time Discovery Directory</h4>
              <p className="text-xs text-stone-600">
                Direct GPS coordinates and turn-by-turn Google Maps directions for stays, guides & landmarks across India.
              </p>
            </div>
            <MapPin className="w-5 h-5 text-[#134E3A] shrink-0" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {markers.slice(0, 10).map((m) => (
              <div
                key={m.id}
                className="bg-white border border-stone-200 rounded-lg p-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs text-stone-500">
                    {m.category || m.location}
                    {m.distanceText ? ` · ${m.distanceText}` : ''}
                  </p>
                  <p className="text-sm font-semibold text-stone-900 truncate">{m.title}</p>
                  <p className="text-xs font-mono text-stone-500 tabular-nums mt-0.5">
                    {m.lat.toFixed(4)}, {m.lng.toFixed(4)}
                  </p>
                </div>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D5B79] hover:underline whitespace-nowrap shrink-0"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Directions
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-stone-200 relative`}>
        <APIProvider apiKey={apiKey} language="en" region="IN" libraries={['marker']}>
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={mapCenter}
            defaultZoom={zoom}
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
            onClick={(ev) => {
              const latLng = ev.detail?.latLng;
              if (onMapClick && latLng && typeof latLng.lat === 'number' && typeof latLng.lng === 'number') {
                onMapClick({
                  lat: Number(latLng.lat.toFixed(5)),
                  lng: Number(latLng.lng.toFixed(5)),
                });
              }
            }}
          >
            <MapCameraSync center={mapCenter} zoom={zoom} />
            {markers.map((item) => (
              <MarkerWithInfo
                key={item.id}
                item={item}
                isSelected={selectedId === item.id}
                onSelect={setSelectedId}
                onNavigate={onNavigate}
                onViewDetails={onViewDetails}
              />
            ))}
          </GoogleMap>
        </APIProvider>
      </div>

      {showCategoryLegend && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-600 px-1">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span><strong className="text-[#991B1B]">★</strong> Selected Destination</span>
            <span><strong className="text-[#7C5438]">F/T</strong> Forts & Temples</span>
            <span><strong className="text-[#0369A1]">W/L</strong> Waterfalls & Lakes</span>
            <span><strong className="text-[#134E3A]">N/A</strong> Nature & Adventure</span>
            <span><strong className="text-[#B45309]">R/C</strong> Dining & Culture</span>
            <span><strong className="text-[#0F766E]">H/G</strong> Stays & Guides</span>
          </div>
          {onMapClick && <span className="text-stone-500">Click anywhere on the map to discover nearby places there.</span>}
        </div>
      )}
    </div>
  );
}
