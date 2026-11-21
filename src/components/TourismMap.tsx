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
import { MapPin, Navigation } from 'lucide-react';
import { api } from '../services/api';

export interface MapMarkerItem {
  id: number | string;
  title: string;
  subtitle?: string;
  location: string;
  lat: number;
  lng: number;
  category?: string;
  priceText?: string;
  distanceText?: string;
  linkTo?: string;
  externalUrl?: string;
  variant?: 'portal' | 'live';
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
}: {
  item: MapMarkerItem;
  isSelected: boolean;
  onSelect: (id: string | number) => void;
  onNavigate?: (link: string) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  const handleClose = useCallback(() => setOpen(false), []);
  const pinColor = isSelected ? '#1D5B79' : item.variant === 'live' ? '#7C5438' : '#134E3A';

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
        <Pin background={pinColor} borderColor="#FFFFFF" glyphColor="#FFFFFF" />
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={handleClose}>
          <div className="p-1 max-w-[230px] text-stone-900">
            <p className="text-xs font-medium text-stone-500">
              {item.category || item.location}
              {item.distanceText ? ` · ${item.distanceText}` : ''}
            </p>
            <h4 className="text-sm font-semibold mt-0.5 leading-snug">{item.title}</h4>
            {item.priceText && <p className="text-xs font-semibold text-[#134E3A] mt-1 tabular-nums">{item.priceText}</p>}
            <div className="mt-2 flex items-center gap-3">
              {item.linkTo && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(item.linkTo!)}
                  className="text-xs font-semibold text-[#1D5B79] hover:underline"
                >
                  View Listing
                </button>
              )}
              {item.externalUrl && (
                <a
                  href={item.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#7C5438] hover:underline"
                >
                  Details
                </a>
              )}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-stone-600 hover:text-stone-900 underline"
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
}

export function TourismMap({
  markers,
  center,
  zoom = 5,
  heightClass = 'h-[420px]',
  onNavigate,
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
            {markers.slice(0, 8).map((m) => (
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
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-stone-200`}>
      <APIProvider apiKey={apiKey} language="en" region="IN" libraries={['marker']}>
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={mapCenter}
          defaultZoom={zoom}
          gestureHandling="greedy"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <MapCameraSync center={mapCenter} zoom={zoom} />
          {markers.map((item) => (
            <MarkerWithInfo
              key={item.id}
              item={item}
              isSelected={selectedId === item.id}
              onSelect={setSelectedId}
              onNavigate={onNavigate}
            />
          ))}
        </GoogleMap>
      </APIProvider>
    </div>
  );
}
