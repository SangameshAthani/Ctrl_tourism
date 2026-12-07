import type { Response } from 'express';
import { INDIA_STATES_AND_UTS } from '../data/indiaStatesAndUTs.ts';
import type { NearbyCategoryKey, NearbyItineraryDay, NearbyTourismPlace } from '../types.ts';

export interface IndiaPlaceSuggestion {
  name: string;
  displayName: string;
  state: string;
  district: string;
  lat: number;
  lng: number;
  source: 'portal' | 'india_directory' | 'live_osm';
}

export interface RealWorldPlace {
  id: string;
  name: string;
  category: string;
  location: string;
  lat: number;
  lng: number;
  distance_km?: number;
  description: string;
  image_url?: string;
  external_url?: string;
  source: 'wikipedia_live' | 'openstreetmap_live';
}

export const NEARBY_CATEGORY_LABELS: Record<Exclude<NearbyCategoryKey, 'all'>, string> = {
  attraction: 'Tourist Attraction',
  waterfall: 'Waterfall',
  fort_monument: 'Fort & Monument',
  temple_heritage: 'Temple & Heritage',
  lake_viewpoint: 'Lake & Viewpoint',
  nature_park: 'Nature Park & Forest',
  adventure: 'Adventure',
  museum: 'Museum',
  cultural: 'Cultural Attraction',
  restaurant: 'Local Restaurant',
  homestay_hotel: 'Homestay & Hotel',
  tour_guide: 'Local Tour Guide',
};

// Fast built-in pan-India hubs covering all 28 States & 8 UTs for instant zero-latency matching
export const PAN_INDIA_PLACES: IndiaPlaceSuggestion[] = [
  ...INDIA_STATES_AND_UTS.map((s) => ({
    name: s.name,
    displayName: `${s.name} (${s.type === 'ut' ? 'Union Territory' : 'State'})`,
    state: s.name,
    district: s.capital,
    lat: s.lat,
    lng: s.lng,
    source: 'india_directory' as const,
  })),
  ...INDIA_STATES_AND_UTS.flatMap((s) =>
    s.spots.map((sp) => ({
      name: sp.name,
      displayName: `${sp.name}, ${s.name}`,
      state: s.name,
      district: sp.district,
      lat: sp.lat,
      lng: sp.lng,
      source: 'india_directory' as const,
    }))
  ),
  { name: 'Jaipur', displayName: 'Jaipur, Rajasthan', state: 'Rajasthan', district: 'Jaipur', lat: 26.9124, lng: 75.7873, source: 'india_directory' },
  { name: 'Udaipur', displayName: 'Udaipur, Rajasthan', state: 'Rajasthan', district: 'Udaipur', lat: 24.5854, lng: 73.7125, source: 'india_directory' },
  { name: 'Jaisalmer', displayName: 'Jaisalmer, Rajasthan', state: 'Rajasthan', district: 'Jaisalmer', lat: 26.9157, lng: 70.9083, source: 'india_directory' },
  { name: 'Varanasi', displayName: 'Varanasi, Uttar Pradesh', state: 'Uttar Pradesh', district: 'Varanasi', lat: 25.3176, lng: 82.9739, source: 'india_directory' },
  { name: 'Agra', displayName: 'Agra, Uttar Pradesh', state: 'Uttar Pradesh', district: 'Agra', lat: 27.1767, lng: 78.0081, source: 'india_directory' },
  { name: 'Rishikesh', displayName: 'Rishikesh, Uttarakhand', state: 'Uttarakhand', district: 'Dehradun', lat: 30.0869, lng: 78.2676, source: 'india_directory' },
  { name: 'Nainital', displayName: 'Nainital, Uttarakhand', state: 'Uttarakhand', district: 'Nainital', lat: 29.3919, lng: 79.4542, source: 'india_directory' },
  { name: 'Manali', displayName: 'Manali, Himachal Pradesh', state: 'Himachal Pradesh', district: 'Kullu', lat: 32.2432, lng: 77.1892, source: 'india_directory' },
  { name: 'Shimla', displayName: 'Shimla, Himachal Pradesh', state: 'Himachal Pradesh', district: 'Shimla', lat: 31.1048, lng: 77.1734, source: 'india_directory' },
  { name: 'Dharamshala', displayName: 'Dharamshala, Himachal Pradesh', state: 'Himachal Pradesh', district: 'Kangra', lat: 32.219, lng: 76.3234, source: 'india_directory' },
  { name: 'Spiti Valley', displayName: 'Spiti Valley, Himachal Pradesh', state: 'Himachal Pradesh', district: 'Lahaul & Spiti', lat: 32.2461, lng: 78.0349, source: 'india_directory' },
  { name: 'Leh', displayName: 'Leh, Ladakh', state: 'Ladakh', district: 'Leh', lat: 34.1526, lng: 77.5771, source: 'india_directory' },
  { name: 'Srinagar', displayName: 'Srinagar, Jammu and Kashmir', state: 'Jammu and Kashmir', district: 'Srinagar', lat: 34.0837, lng: 74.7973, source: 'india_directory' },
  { name: 'Amritsar', displayName: 'Amritsar, Punjab', state: 'Punjab', district: 'Amritsar', lat: 31.634, lng: 74.8723, source: 'india_directory' },
  { name: 'New Delhi', displayName: 'New Delhi, Delhi (NCT)', state: 'Delhi (NCT)', district: 'New Delhi', lat: 28.6139, lng: 77.209, source: 'india_directory' },
  { name: 'Mumbai', displayName: 'Mumbai, Maharashtra', state: 'Maharashtra', district: 'Mumbai', lat: 19.076, lng: 72.8777, source: 'india_directory' },
  { name: 'Pune', displayName: 'Pune, Maharashtra', state: 'Maharashtra', district: 'Pune', lat: 18.5204, lng: 73.8567, source: 'india_directory' },
  { name: 'Goa', displayName: 'Panaji & Coastal Goa, Goa', state: 'Goa', district: 'North Goa', lat: 15.4909, lng: 73.8278, source: 'india_directory' },
  { name: 'Munnar', displayName: 'Munnar, Kerala', state: 'Kerala', district: 'Idukki', lat: 10.0889, lng: 77.0595, source: 'india_directory' },
  { name: 'Alleppey', displayName: 'Alappuzha (Alleppey), Kerala', state: 'Kerala', district: 'Alappuzha', lat: 9.4981, lng: 76.3388, source: 'india_directory' },
  { name: 'Kochi', displayName: 'Fort Kochi, Kerala', state: 'Kerala', district: 'Ernakulam', lat: 9.9312, lng: 76.2673, source: 'india_directory' },
  { name: 'Wayanad', displayName: 'Wayanad, Kerala', state: 'Kerala', district: 'Wayanad', lat: 11.6854, lng: 76.132, source: 'india_directory' },
  { name: 'Ooty', displayName: 'Ooty (Udhagamandalam), Tamil Nadu', state: 'Tamil Nadu', district: 'Nilgiris', lat: 11.4102, lng: 76.695, source: 'india_directory' },
  { name: 'Madurai', displayName: 'Madurai, Tamil Nadu', state: 'Tamil Nadu', district: 'Madurai', lat: 9.9252, lng: 78.1198, source: 'india_directory' },
  { name: 'Bengaluru', displayName: 'Bengaluru, Karnataka', state: 'Karnataka', district: 'Bengaluru Urban', lat: 12.9716, lng: 77.5946, source: 'india_directory' },
  { name: 'Coorg', displayName: 'Coorg (Kodagu), Karnataka', state: 'Karnataka', district: 'Kodagu', lat: 12.3375, lng: 75.8069, source: 'india_directory' },
  { name: 'Hampi', displayName: 'Hampi, Karnataka', state: 'Karnataka', district: 'Vijayanagara', lat: 15.335, lng: 76.46, source: 'india_directory' },
  { name: 'Mysuru', displayName: 'Mysuru, Karnataka', state: 'Karnataka', district: 'Mysuru', lat: 12.2958, lng: 76.6394, source: 'india_directory' },
  { name: 'Gokarna', displayName: 'Gokarna, Karnataka', state: 'Karnataka', district: 'Uttara Kannada', lat: 14.5479, lng: 74.3188, source: 'india_directory' },
  { name: 'Darjeeling', displayName: 'Darjeeling, West Bengal', state: 'West Bengal', district: 'Darjeeling', lat: 27.041, lng: 88.2663, source: 'india_directory' },
  { name: 'Shillong', displayName: 'Shillong & Sohra, Meghalaya', state: 'Meghalaya', district: 'East Khasi Hills', lat: 25.5788, lng: 91.8933, source: 'india_directory' },
  { name: 'Gangtok', displayName: 'Gangtok, Sikkim', state: 'Sikkim', district: 'Gangtok', lat: 27.3314, lng: 88.6138, source: 'india_directory' },
  { name: 'Puri', displayName: 'Puri & Konark, Odisha', state: 'Odisha', district: 'Puri', lat: 19.8135, lng: 85.8312, source: 'india_directory' },
  { name: 'Hyderabad', displayName: 'Hyderabad, Telangana', state: 'Telangana', district: 'Hyderabad', lat: 17.385, lng: 78.4867, source: 'india_directory' },
];

const autocompleteCache = new Map<string, { ts: number; items: IndiaPlaceSuggestion[] }>();
const discoverCache = new Map<string, { ts: number; center: { lat: number; lng: number; label: string }; places: RealWorldPlace[] }>();
const nearbyLiveCache = new Map<string, { ts: number; livePlaces: NearbyTourismPlace[] }>();
const CACHE_TTL_MS = 1000 * 60 * 10;

export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'SmartLocalTourismIndia/1.0 (https://smarttourism.in)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchIndiaPlaces(query: string, portalPlaces: IndiaPlaceSuggestion[] = []): Promise<IndiaPlaceSuggestion[]> {
  const clean = query.trim();
  const qLower = clean.toLowerCase();

  const merged = new Map<string, IndiaPlaceSuggestion>();
  for (const item of [...portalPlaces, ...PAN_INDIA_PLACES]) {
    if (
      !clean ||
      item.name.toLowerCase().includes(qLower) ||
      item.displayName.toLowerCase().includes(qLower) ||
      item.state.toLowerCase().includes(qLower) ||
      item.district.toLowerCase().includes(qLower)
    ) {
      const key = item.name.toLowerCase();
      if (!merged.has(key)) merged.set(key, item);
    }
  }

  if (clean.length < 2) {
    return Array.from(merged.values()).slice(0, 12);
  }

  const cached = autocompleteCache.get(qLower);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    for (const c of cached.items) {
      if (!merged.has(c.name.toLowerCase())) merged.set(c.name.toLowerCase(), c);
    }
    return Array.from(merged.values()).slice(0, 12);
  }

  const url = `https://nominatim.openstreetmap.org/search?countrycodes=in&format=jsonv2&addressdetails=1&limit=7&q=${encodeURIComponent(clean)}`;
  const osmRows = await fetchJsonWithTimeout<
    Array<{
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state_district?: string;
        county?: string;
        state?: string;
      };
    }>
  >(url, 3000);

  const liveItems: IndiaPlaceSuggestion[] = [];
  if (Array.isArray(osmRows)) {
    for (const row of osmRows) {
      const addr = row.address || {};
      const shortName = row.name || addr.city || addr.town || addr.village || row.display_name.split(',')[0].trim();
      const state = addr.state || 'India';
      const district = addr.state_district || addr.county || shortName;
      const lat = Number(row.lat);
      const lng = Number(row.lon);
      if (!Number.isNaN(lat) && !Number.isNaN(lng) && shortName) {
        const suggestion: IndiaPlaceSuggestion = {
          name: shortName,
          displayName: `${shortName}, ${state}`,
          state,
          district,
          lat,
          lng,
          source: 'live_osm',
        };
        liveItems.push(suggestion);
        if (!merged.has(shortName.toLowerCase())) {
          merged.set(shortName.toLowerCase(), suggestion);
        }
      }
    }
    autocompleteCache.set(qLower, { ts: Date.now(), items: liveItems });
  }

  return Array.from(merged.values()).slice(0, 12);
}

function classifyPlaceText(name: string, rawTags?: Record<string, string>): Exclude<NearbyCategoryKey, 'all'> {
  const lower = `${name} ${rawTags?.tourism || ''} ${rawTags?.historic || ''} ${rawTags?.natural || ''} ${rawTags?.waterway || ''} ${rawTags?.amenity || ''} ${rawTags?.leisure || ''} ${rawTags?.description || ''}`.toLowerCase();

  if (rawTags?.waterway === 'waterfall' || /waterfall|falls|cascade|jalapata/.test(lower)) return 'waterfall';
  if (rawTags?.tourism === 'museum' || /museum|gallery|planetarium/.test(lower)) return 'museum';
  if (
    rawTags?.historic === 'fort' ||
    rawTags?.historic === 'castle' ||
    rawTags?.historic === 'palace' ||
    rawTags?.historic === 'monument' ||
    rawTags?.historic === 'ruins' ||
    /\bfort\b|palace|citadel|mahal|stupa|stepwell|baori|minar|tomb|ruins|monument/.test(lower)
  ) {
    return 'fort_monument';
  }
  if (
    rawTags?.amenity === 'place_of_worship' ||
    /temple|monastery|gompa|church|basilica|mosque|gurudwara|shrine|ghat|ashram/.test(lower)
  ) {
    return 'temple_heritage';
  }
  if (
    rawTags?.tourism === 'viewpoint' ||
    rawTags?.natural === 'water' ||
    /lake|viewpoint|point|peak|hill|backwater|lagoon|river|dam|reservoir|sunrise|sunset/.test(lower)
  ) {
    return 'lake_viewpoint';
  }
  if (
    rawTags?.leisure === 'nature_reserve' ||
    rawTags?.boundary === 'national_park' ||
    /national park|sanctuary|forest|biosphere|botanical|garden|reserve|valley|caves/.test(lower)
  ) {
    return 'nature_park';
  }
  if (/trek|rafting|adventure|camp|snorkel|kayak|safari|paragliding|trail|atoll/.test(lower)) return 'adventure';
  if (rawTags?.amenity === 'restaurant' || rawTags?.amenity === 'cafe' || /restaurant|kitchen|dhaba|cafe|bhojanalaya|dining/.test(lower)) {
    return 'restaurant';
  }
  if (
    rawTags?.tourism === 'guest_house' ||
    rawTags?.tourism === 'hotel' ||
    rawTags?.tourism === 'hostel' ||
    /homestay|hotel|resort|haveli|estate|guest house|lodge/.test(lower)
  ) {
    return 'homestay_hotel';
  }
  if (/handicraft|artisan|craft|village|cultural|folk|music|dance|atelier|loom|silk|bazaar/.test(lower)) return 'cultural';
  return 'attraction';
}

async function enrichWithOsrmRouting(
  center: { lat: number; lng: number },
  places: NearbyTourismPlace[]
): Promise<void> {
  const candidates = places.slice(0, 14).filter((p) => p.distance_km > 0.1 && p.distance_km <= 150);
  if (candidates.length === 0) return;

  const coordParts = [`${center.lng},${center.lat}`, ...candidates.map((p) => `${p.lng},${p.lat}`)];
  const osrmUrl = `https://router.project-osrm.org/table/v1/driving/${coordParts.join(';')}?sources=0&annotations=duration,distance`;

  const data = await fetchJsonWithTimeout<{
    code?: string;
    durations?: Array<Array<number | null>>;
    distances?: Array<Array<number | null>>;
  }>(osrmUrl, 2400);

  if (!data || data.code !== 'Ok' || !data.durations?.[0] || !data.distances?.[0]) {
    return;
  }

  const durations = data.durations[0];
  const distances = data.distances[0];
  for (let i = 0; i < candidates.length; i++) {
    const durSec = durations[i + 1];
    const distM = distances[i + 1];
    if (typeof durSec === 'number' && Number.isFinite(durSec) && durSec > 0) {
      candidates[i].travel_time_min = Math.max(1, Math.round(durSec / 60));
    }
    if (typeof distM === 'number' && Number.isFinite(distM) && distM > 0) {
      candidates[i].road_distance_km = Number((distM / 1000).toFixed(1));
    }
  }
}

export interface PortalDestinationLite {
  id: number;
  name: string;
  slug: string;
  region: string;
  district: string;
  tagline: string;
  description: string;
  lat: number;
  lng: number;
  image_url: string;
  rating_avg: number;
  review_count: number;
}

export interface PortalListingLite {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  listing_type: 'homestay' | 'guide' | 'cultural' | 'restaurant';
  category_label: string;
  location: string;
  lat: number;
  lng: number;
  price_per_unit: number;
  price_unit: string;
  rating_avg: number;
  review_count: number;
  images: string[];
}

export async function discoverNearbyTourism(params: {
  q?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  category?: NearbyCategoryKey;
  interests?: string[];
  sort?: 'recommended' | 'distance' | 'rating';
  portalPlaces: IndiaPlaceSuggestion[];
  portalDestinations: PortalDestinationLite[];
  portalListings: PortalListingLite[];
}): Promise<{
  center: { lat: number; lng: number; label: string; state?: string };
  radiusKm: number;
  places: NearbyTourismPlace[];
  extendedPopular: NearbyTourismPlace[];
  nearbyBusinesses: Array<PortalListingLite & { distance_km: number }>;
  sourcesUsed: string[];
}> {
  const radiusKm = [5, 10, 25, 50, 100].includes(Number(params.radiusKm)) ? Number(params.radiusKm) : 25;
  let targetLat = params.lat;
  let targetLng = params.lng;
  let targetLabel = params.q?.trim() || '';
  let targetState: string | undefined;

  if ((targetLat === undefined || targetLng === undefined || Number.isNaN(targetLat) || Number.isNaN(targetLng)) && params.q?.trim()) {
    const matches = await searchIndiaPlaces(params.q.trim(), params.portalPlaces);
    if (matches.length > 0) {
      targetLat = matches[0].lat;
      targetLng = matches[0].lng;
      targetLabel = matches[0].displayName;
      targetState = matches[0].state;
    }
  }

  if (targetLat === undefined || targetLng === undefined || Number.isNaN(targetLat) || Number.isNaN(targetLng)) {
    targetLat = 15.335;
    targetLng = 76.46;
    targetLabel = 'Hampi, Karnataka';
    targetState = 'Karnataka';
  }

  if (!targetLabel) {
    // Reverse label from nearest known India hub
    let closest = PAN_INDIA_PLACES[0];
    let bestD = Infinity;
    for (const p of [...params.portalPlaces, ...PAN_INDIA_PLACES]) {
      const d = haversineDistanceKm(targetLat, targetLng, p.lat, p.lng);
      if (d < bestD) {
        bestD = d;
        closest = p;
      }
    }
    targetLabel = bestD <= 40 ? `Near ${closest.displayName}` : `${targetLat.toFixed(3)}°N, ${targetLng.toFixed(3)}°E`;
    targetState = closest.state;
  }

  const cacheKey = `${targetLat.toFixed(2)},${targetLng.toFixed(2)}:${radiusKm}`;
  let livePlaces: NearbyTourismPlace[] = [];
  const cachedLive = nearbyLiveCache.get(cacheKey);
  if (cachedLive && Date.now() - cachedLive.ts < CACHE_TTL_MS) {
    livePlaces = cachedLive.livePlaces.map((p) => ({ ...p }));
  } else {
    const wikiRadiusM = Math.min(10000, radiusKm * 1000);
    const overpassRadiusM = Math.min(45000, radiusKm * 1000);
    const wikiGeoUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gsradius=${wikiRadiusM}&gslimit=14&gscoord=${targetLat}|${targetLng}&format=json`;
    const overpassQuery = `[out:json][timeout:5];(node["tourism"~"attraction|museum|viewpoint|guest_house|hotel|gallery"](around:${overpassRadiusM},${targetLat},${targetLng});node["historic"~"monument|fort|palace|ruins|castle|temple"](around:${overpassRadiusM},${targetLat},${targetLng});node["waterway"="waterfall"](around:${overpassRadiusM},${targetLat},${targetLng});node["leisure"="nature_reserve"](around:${overpassRadiusM},${targetLat},${targetLng});node["amenity"="restaurant"](around:${Math.min(15000, overpassRadiusM)},${targetLat},${targetLng}););out body 24;`;
    const overpassUrl = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`;

    const [wikiGeo, overpassData] = await Promise.all([
      fetchJsonWithTimeout<{
        query?: { geosearch?: Array<{ pageid: number; title: string; lat: number; lon: number; dist: number }> };
      }>(wikiGeoUrl, 4000),
      fetchJsonWithTimeout<{
        elements?: Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }>;
      }>(overpassUrl, 4500),
    ]);

    const seenLive = new Set<string>();
    const geoHits = wikiGeo?.query?.geosearch || [];
    if (geoHits.length > 0) {
      const pageIds = geoHits.map((g) => g.pageid).join('|');
      const detailsUrl = `https://en.wikipedia.org/w/api.php?action=query&pageids=${pageIds}&prop=extracts|pageimages|info&inprop=url&exintro=1&explaintext=1&exsentences=2&pithumbsize=640&format=json`;
      const details = await fetchJsonWithTimeout<{
        query?: {
          pages?: Record<
            string,
            { pageid: number; title: string; extract?: string; fullurl?: string; thumbnail?: { source: string } }
          >;
        };
      }>(detailsUrl, 3800);

      const pagesMap = details?.query?.pages || {};
      for (const hit of geoHits) {
        if (!hit.title) continue;
        const norm = hit.title.toLowerCase();
        if (seenLive.has(norm)) continue;
        seenLive.add(norm);
        const page = pagesMap[String(hit.pageid)];
        const catKey = classifyPlaceText(`${hit.title} ${page?.extract || ''}`);
        const distKm = haversineDistanceKm(targetLat, targetLng, hit.lat, hit.lon);
        livePlaces.push({
          id: `wiki-${hit.pageid}`,
          name: hit.title,
          categoryKey: catKey,
          categoryLabel: NEARBY_CATEGORY_LABELS[catKey],
          location: targetLabel,
          lat: hit.lat,
          lng: hit.lon,
          distance_km: distKm,
          description:
            page?.extract?.trim() ||
            `Landmark documented on Wikipedia located ${distKm} km from ${targetLabel}.`,
          image_url: page?.thumbnail?.source,
          external_url: page?.fullurl || `https://en.wikipedia.org/?curid=${hit.pageid}`,
          data_origin: 'wikipedia_live',
          recommendation_score: 0,
        });
      }
    }

    for (const el of overpassData?.elements || []) {
      const tags = el.tags || {};
      const name = (tags['name:en'] || tags.name || '').trim();
      if (!name || seenLive.has(name.toLowerCase())) continue;
      seenLive.add(name.toLowerCase());
      const catKey = classifyPlaceText(name, tags);
      const distKm = haversineDistanceKm(targetLat, targetLng, el.lat, el.lon);
      const addr = [tags['addr:street'], tags['addr:city'] || targetLabel].filter(Boolean).join(', ');
      livePlaces.push({
        id: `osm-${el.id}`,
        name,
        categoryKey: catKey,
        categoryLabel: NEARBY_CATEGORY_LABELS[catKey],
        location: addr || targetLabel,
        lat: el.lat,
        lng: el.lon,
        distance_km: distKm,
        opening_hours: tags.opening_hours || undefined,
        description:
          tags.description ||
          `${NEARBY_CATEGORY_LABELS[catKey]} mapped on OpenStreetMap near ${targetLabel}. Verify current hours locally before visiting.`,
        external_url: tags.website || `https://www.openstreetmap.org/node/${el.id}`,
        data_origin: 'openstreetmap_live',
        recommendation_score: 0,
      });
    }

    if (livePlaces.length > 0) {
      nearbyLiveCache.set(cacheKey, { ts: Date.now(), livePlaces });
    }
  }

  // Merge Portal Destinations, Verified Portal Listings, and Authoritative State/UT Curated Spots
  const combined: NearbyTourismPlace[] = [...livePlaces];
  const seenKeys = new Set(combined.map((p) => p.name.toLowerCase()));

  for (const dest of params.portalDestinations) {
    const distKm = haversineDistanceKm(targetLat, targetLng, dest.lat, dest.lng);
    if (seenKeys.has(dest.name.toLowerCase())) continue;
    seenKeys.add(dest.name.toLowerCase());
    const catKey = classifyPlaceText(`${dest.name} ${dest.tagline} ${dest.description}`);
    combined.push({
      id: `portal-dest-${dest.id}`,
      name: dest.name,
      categoryKey: catKey,
      categoryLabel: NEARBY_CATEGORY_LABELS[catKey],
      location: `${dest.district}, ${dest.region}`,
      lat: dest.lat,
      lng: dest.lng,
      distance_km: distKm,
      rating_avg: dest.review_count > 0 ? dest.rating_avg : undefined,
      review_count: dest.review_count > 0 ? dest.review_count : undefined,
      description: dest.tagline || dest.description,
      image_url: dest.image_url,
      portal_link: `/destinations/${dest.slug}`,
      data_origin: 'portal_verified',
      recommendation_score: 0,
    });
  }

  for (const listing of params.portalListings) {
    const distKm = haversineDistanceKm(targetLat, targetLng, listing.lat, listing.lng);
    if (seenKeys.has(listing.title.toLowerCase())) continue;
    seenKeys.add(listing.title.toLowerCase());
    const catKey: Exclude<NearbyCategoryKey, 'all'> =
      listing.listing_type === 'homestay'
        ? 'homestay_hotel'
        : listing.listing_type === 'guide'
          ? 'tour_guide'
          : listing.listing_type === 'restaurant'
            ? 'restaurant'
            : 'cultural';
    combined.push({
      id: `portal-listing-${listing.id}`,
      name: listing.title,
      categoryKey: catKey,
      categoryLabel: NEARBY_CATEGORY_LABELS[catKey],
      location: listing.location,
      lat: listing.lat,
      lng: listing.lng,
      distance_km: distKm,
      rating_avg: listing.review_count > 0 ? listing.rating_avg : undefined,
      review_count: listing.review_count > 0 ? listing.review_count : undefined,
      price_text: `₹${Number(listing.price_per_unit).toLocaleString('en-IN')} / ${listing.price_unit}`,
      description: listing.subtitle || listing.description,
      image_url: listing.images?.[0],
      portal_link: `/listings/${listing.id}`,
      data_origin: 'portal_verified',
      recommendation_score: 0,
    });
  }

  for (const st of INDIA_STATES_AND_UTS) {
    for (const sp of st.spots) {
      if (seenKeys.has(sp.name.toLowerCase())) continue;
      seenKeys.add(sp.name.toLowerCase());
      const distKm = haversineDistanceKm(targetLat, targetLng, sp.lat, sp.lng);
      combined.push({
        id: `dir-${st.code}-${sp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: sp.name,
        categoryKey: sp.category,
        categoryLabel: NEARBY_CATEGORY_LABELS[sp.category],
        location: `${sp.district}, ${st.name}`,
        lat: sp.lat,
        lng: sp.lng,
        distance_km: distKm,
        description: sp.summary,
        external_url: st.officialTourismUrl,
        unesco_or_asi: sp.unescoOrAsi,
        data_origin: 'directory_reference',
        recommendation_score: 0,
      });
    }
  }

  // Score every place smartly based on proximity, interests, verified portal/heritage significance
  const interestTokens = (params.interests || []).map((s) => s.toLowerCase());
  for (const p of combined) {
    const proximityScore = Math.max(0, 60 - p.distance_km * 0.65);
    const originBonus =
      p.data_origin === 'portal_verified'
        ? 14
        : p.data_origin === 'wikipedia_live'
          ? 10
          : p.data_origin === 'openstreetmap_live'
            ? 8
            : p.unesco_or_asi
              ? 12
              : 6;
    const ratingBonus = p.rating_avg ? p.rating_avg * 2.5 : 0;
    let interestBonus = 0;
    const haystack = `${p.name} ${p.categoryLabel} ${p.description}`.toLowerCase();
    for (const tok of interestTokens) {
      if (tok && haystack.includes(tok)) interestBonus += 12;
    }
    p.recommendation_score = Number((proximityScore + originBonus + ratingBonus + interestBonus).toFixed(1));
  }

  const filterCat = params.category && params.category !== 'all' ? params.category : null;

  let withinRadius = combined.filter((p) => p.distance_km <= radiusKm && (!filterCat || p.categoryKey === filterCat));
  const extendedPopular = combined
    .filter(
      (p) =>
        p.distance_km > radiusKm &&
        p.distance_km <= Math.max(radiusKm * 3, 280) &&
        (!filterCat || p.categoryKey === filterCat) &&
        (p.data_origin === 'portal_verified' || Boolean(p.unesco_or_asi) || Boolean(p.image_url))
    )
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, 6)
    .map((p) => ({ ...p, is_extended_popular: true }));

  // Sort within radius
  if (params.sort === 'distance') {
    withinRadius.sort((a, b) => a.distance_km - b.distance_km);
  } else if (params.sort === 'rating') {
    withinRadius.sort((a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || a.distance_km - b.distance_km);
  } else {
    withinRadius.sort((a, b) => b.recommendation_score - a.recommendation_score || a.distance_km - b.distance_km);
  }

  withinRadius = withinRadius.slice(0, 24);

  // Enrich top results with live OSRM road distance & driving duration (omitted cleanly if OSRM unavailable)
  await enrichWithOsrmRouting({ lat: targetLat, lng: targetLng }, withinRadius);

  // Nearby verified bookable local businesses within max(radiusKm, 150km)
  const nearbyBusinesses = params.portalListings
    .map((l) => ({
      ...l,
      distance_km: haversineDistanceKm(targetLat, targetLng, l.lat, l.lng),
    }))
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, 6);

  const sourcesUsed = Array.from(
    new Set(
      withinRadius.map((p) =>
        p.data_origin === 'wikipedia_live'
          ? 'Wikipedia GeoSearch (Live)'
          : p.data_origin === 'openstreetmap_live'
            ? 'OpenStreetMap Overpass (Live)'
            : p.data_origin === 'portal_verified'
              ? 'Portal Verified Listings'
              : 'India 28 States & 8 UTs Reference Directory'
      )
    )
  );

  return {
    center: { lat: targetLat, lng: targetLng, label: targetLabel, state: targetState },
    radiusKm,
    places: withinRadius,
    extendedPopular,
    nearbyBusinesses,
    sourcesUsed,
  };
}

export function buildNearbyTripItinerary(params: {
  destinationLabel: string;
  daysCount: number;
  places: NearbyTourismPlace[];
}): { summary: string; days: NearbyItineraryDay[] } {
  const daysNum = Math.max(1, Math.min(5, Number(params.daysCount) || 2));
  const morningPool = params.places.filter((p) =>
    ['fort_monument', 'temple_heritage', 'museum', 'attraction'].includes(p.categoryKey)
  );
  const afternoonPool = params.places.filter((p) =>
    ['waterfall', 'nature_park', 'lake_viewpoint', 'adventure'].includes(p.categoryKey)
  );
  const eveningPool = params.places.filter((p) =>
    ['cultural', 'restaurant', 'homestay_hotel', 'tour_guide', 'lake_viewpoint'].includes(p.categoryKey)
  );
  const fallbackPool = [...params.places];

  const usedIds = new Set<string>();
  const pickNext = (pool: NearbyTourismPlace[]): NearbyTourismPlace | undefined => {
    const found = pool.find((p) => !usedIds.has(p.id)) || fallbackPool.find((p) => !usedIds.has(p.id));
    if (found) usedIds.add(found.id);
    return found;
  };

  const days: NearbyItineraryDay[] = [];
  for (let d = 1; d <= daysNum; d++) {
    const morning = pickNext(morningPool);
    const afternoon = pickNext(afternoonPool);
    const evening = pickNext(eveningPool);

    days.push({
      dayNumber: d,
      title:
        d === 1
          ? `Heritage & Natural Highlights around ${params.destinationLabel}`
          : `Local Discovery Trail — Day ${d}`,
      slots: [
        morning
          ? {
              period: 'Morning',
              placeName: morning.name,
              categoryLabel: morning.categoryLabel,
              distanceKm: morning.distance_km,
              notes: morning.description,
              lat: morning.lat,
              lng: morning.lng,
              portalLink: morning.portal_link,
              externalUrl: morning.external_url,
            }
          : {
              period: 'Morning',
              placeName: `Heritage Walk in ${params.destinationLabel}`,
              categoryLabel: 'Temple & Heritage',
              notes: 'Start early to explore historic lanes and local monuments at a relaxed pace.',
            },
        afternoon
          ? {
              period: 'Afternoon',
              placeName: afternoon.name,
              categoryLabel: afternoon.categoryLabel,
              distanceKm: afternoon.distance_km,
              notes: afternoon.description,
              lat: afternoon.lat,
              lng: afternoon.lng,
              portalLink: afternoon.portal_link,
              externalUrl: afternoon.external_url,
            }
          : {
              period: 'Afternoon',
              placeName: `Scenic Nature & Viewpoint Excursion near ${params.destinationLabel}`,
              categoryLabel: 'Nature Park & Forest',
              notes: 'Explore nearby natural landscapes, viewpoints, or waterfalls.',
            },
        evening
          ? {
              period: 'Evening',
              placeName: evening.name,
              categoryLabel: evening.categoryLabel,
              distanceKm: evening.distance_km,
              notes: evening.description,
              lat: evening.lat,
              lng: evening.lng,
              portalLink: evening.portal_link,
              externalUrl: evening.external_url,
            }
          : {
              period: 'Evening',
              placeName: `Local Cuisine & Cultural Market in ${params.destinationLabel}`,
              categoryLabel: 'Cultural Attraction',
              notes: 'Savor regional dishes and browse verified local craft collectives.',
            },
      ],
    });
  }

  return {
    summary: `Auto-generated ${daysNum}-day nearby trip built from discovered attractions around ${params.destinationLabel}. Customize any stop or save directly to your account.`,
    days,
  };
}

// Keep existing discoverRealWorldPlaces export for backward compatibility with ExplorePage
export async function discoverRealWorldPlaces(params: {
  q?: string;
  lat?: number;
  lng?: number;
  portalPlaces?: IndiaPlaceSuggestion[];
}): Promise<{ center: { lat: number; lng: number; label: string }; places: RealWorldPlace[] }> {
  let targetLat = params.lat;
  let targetLng = params.lng;
  let targetLabel = params.q?.trim() || 'India';

  if ((targetLat === undefined || targetLng === undefined || Number.isNaN(targetLat) || Number.isNaN(targetLng)) && params.q?.trim()) {
    const matches = await searchIndiaPlaces(params.q.trim(), params.portalPlaces || []);
    if (matches.length > 0) {
      targetLat = matches[0].lat;
      targetLng = matches[0].lng;
      targetLabel = matches[0].displayName;
    }
  }

  if (targetLat === undefined || targetLng === undefined || Number.isNaN(targetLat) || Number.isNaN(targetLng)) {
    targetLat = 26.9124;
    targetLng = 75.7873;
    targetLabel = 'Jaipur, Rajasthan';
  }

  const cacheKey = `${targetLat.toFixed(2)},${targetLng.toFixed(2)}`;
  const cached = discoverCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return { center: { lat: targetLat, lng: targetLng, label: targetLabel }, places: cached.places };
  }

  const wikiGeoUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gsradius=10000&gslimit=12&gscoord=${targetLat}|${targetLng}&format=json`;
  const overpassQuery = `[out:json][timeout:4];(node["tourism"~"attraction|museum|viewpoint|guest_house"](around:10000,${targetLat},${targetLng});node["historic"~"monument|temple|fort|palace|ruins"](around:10000,${targetLat},${targetLng}););out body 12;`;
  const overpassUrl = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`;

  const [wikiGeo, overpassData] = await Promise.all([
    fetchJsonWithTimeout<{
      query?: { geosearch?: Array<{ pageid: number; title: string; lat: number; lon: number; dist: number }> };
    }>(wikiGeoUrl, 4500),
    fetchJsonWithTimeout<{
      elements?: Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }>;
    }>(overpassUrl, 4500),
  ]);

  const results: RealWorldPlace[] = [];
  const seenNames = new Set<string>();

  const geoHits = wikiGeo?.query?.geosearch || [];
  if (geoHits.length > 0) {
    const pageIds = geoHits.map((g) => g.pageid).join('|');
    const detailsUrl = `https://en.wikipedia.org/w/api.php?action=query&pageids=${pageIds}&prop=extracts|pageimages|info&inprop=url&exintro=1&explaintext=1&exsentences=2&pithumbsize=640&format=json`;
    const details = await fetchJsonWithTimeout<{
      query?: {
        pages?: Record<
          string,
          { pageid: number; title: string; extract?: string; fullurl?: string; thumbnail?: { source: string } }
        >;
      };
    }>(detailsUrl, 4000);

    const pagesMap = details?.query?.pages || {};
    for (const hit of geoHits) {
      const page = pagesMap[String(hit.pageid)];
      if (!hit.title) continue;
      seenNames.add(hit.title.toLowerCase());
      results.push({
        id: `wiki-${hit.pageid}`,
        name: hit.title,
        category: 'Landmark & Heritage',
        location: targetLabel,
        lat: hit.lat,
        lng: hit.lon,
        distance_km: Number((hit.dist / 1000).toFixed(1)),
        description:
          page?.extract?.trim() ||
          `Real-world landmark near ${targetLabel} (${(hit.dist / 1000).toFixed(1)} km from center).`,
        image_url: page?.thumbnail?.source,
        external_url: page?.fullurl || `https://en.wikipedia.org/?curid=${hit.pageid}`,
        source: 'wikipedia_live',
      });
    }
  }

  for (const el of overpassData?.elements || []) {
    const tags = el.tags || {};
    const name = tags['name:en'] || tags.name;
    if (!name || seenNames.has(name.toLowerCase())) continue;
    seenNames.add(name.toLowerCase());

    const rawCat = tags.tourism || tags.historic || 'Attraction';
    const category =
      rawCat === 'guest_house'
        ? 'Local Guest House'
        : rawCat === 'museum'
          ? 'Museum & Culture'
          : rawCat === 'viewpoint'
            ? 'Scenic Viewpoint'
            : rawCat.charAt(0).toUpperCase() + rawCat.slice(1).replace(/_/g, ' ');

    const addrParts = [tags['addr:street'], tags['addr:city'] || targetLabel].filter(Boolean);
    results.push({
      id: `osm-${el.id}`,
      name,
      category,
      location: addrParts.join(', '),
      lat: el.lat,
      lng: el.lon,
      distance_km: haversineDistanceKm(targetLat, targetLng, el.lat, el.lon),
      description:
        tags.description ||
        `${category} mapped on OpenStreetMap in ${addrParts.join(', ')}. Open directions for live route guidance.`,
      external_url: `https://www.openstreetmap.org/node/${el.id}`,
      source: 'openstreetmap_live',
    });
  }

  results.sort((a, b) => (a.distance_km ?? 999) - (b.distance_km ?? 999));
  const finalPlaces = results.slice(0, 12);
  if (finalPlaces.length > 0) {
    discoverCache.set(cacheKey, {
      ts: Date.now(),
      center: { lat: targetLat, lng: targetLng, label: targetLabel },
      places: finalPlaces,
    });
  }

  return {
    center: { lat: targetLat, lng: targetLng, label: targetLabel },
    places: finalPlaces,
  };
}

// ---------- REAL-TIME SSE BROADCAST HUB ----------
const sseClients = new Set<Response>();

export function registerSseClient(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, timestamp: new Date().toISOString() })}\n\n`);
  sseClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(`event: ping\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 25000);

  res.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
}

export function broadcastRealtimeEvent(eventType: string, payload: Record<string, unknown> = {}) {
  const data = JSON.stringify({ type: eventType, ...payload, timestamp: new Date().toISOString() });
  for (const client of sseClients) {
    try {
      client.write(`event: ${eventType}\ndata: ${data}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}
