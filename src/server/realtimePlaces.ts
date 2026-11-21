import type { Response } from 'express';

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

// Fast built-in pan-India hubs covering all regions/states for instant zero-latency matching
export const PAN_INDIA_PLACES: IndiaPlaceSuggestion[] = [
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
  { name: 'Srinagar', displayName: 'Srinagar, Jammu & Kashmir', state: 'Jammu & Kashmir', district: 'Srinagar', lat: 34.0837, lng: 74.7973, source: 'india_directory' },
  { name: 'Amritsar', displayName: 'Amritsar, Punjab', state: 'Punjab', district: 'Amritsar', lat: 31.634, lng: 74.8723, source: 'india_directory' },
  { name: 'New Delhi', displayName: 'New Delhi, Delhi', state: 'Delhi', district: 'New Delhi', lat: 28.6139, lng: 77.209, source: 'india_directory' },
  { name: 'Mumbai', displayName: 'Mumbai, Maharashtra', state: 'Maharashtra', district: 'Mumbai', lat: 19.076, lng: 72.8777, source: 'india_directory' },
  { name: 'Pune', displayName: 'Pune, Maharashtra', state: 'Maharashtra', district: 'Pune', lat: 18.5204, lng: 73.8567, source: 'india_directory' },
  { name: 'Aurangabad', displayName: 'Chhatrapati Sambhajinagar (Ajanta-Ellora), Maharashtra', state: 'Maharashtra', district: 'Aurangabad', lat: 19.8762, lng: 75.3433, source: 'india_directory' },
  { name: 'Goa', displayName: 'Panaji & Coastal Goa, Goa', state: 'Goa', district: 'North Goa', lat: 15.2993, lng: 74.124, source: 'india_directory' },
  { name: 'Rann of Kutch', displayName: 'Bhuj & Rann of Kutch, Gujarat', state: 'Gujarat', district: 'Kachchh', lat: 23.7337, lng: 69.8597, source: 'india_directory' },
  { name: 'Ahmedabad', displayName: 'Ahmedabad, Gujarat', state: 'Gujarat', district: 'Ahmedabad', lat: 23.0225, lng: 72.5714, source: 'india_directory' },
  { name: 'Khajuraho', displayName: 'Khajuraho, Madhya Pradesh', state: 'Madhya Pradesh', district: 'Chhatarpur', lat: 24.8318, lng: 79.9199, source: 'india_directory' },
  { name: 'Bhopal', displayName: 'Bhopal, Madhya Pradesh', state: 'Madhya Pradesh', district: 'Bhopal', lat: 23.2599, lng: 77.4126, source: 'india_directory' },
  { name: 'Munnar', displayName: 'Munnar, Kerala', state: 'Kerala', district: 'Idukki', lat: 10.0889, lng: 77.0595, source: 'india_directory' },
  { name: 'Alleppey', displayName: 'Alappuzha (Alleppey), Kerala', state: 'Kerala', district: 'Alappuzha', lat: 9.4981, lng: 76.3388, source: 'india_directory' },
  { name: 'Kochi', displayName: 'Fort Kochi, Kerala', state: 'Kerala', district: 'Ernakulam', lat: 9.9312, lng: 76.2673, source: 'india_directory' },
  { name: 'Wayanad', displayName: 'Wayanad, Kerala', state: 'Kerala', district: 'Wayanad', lat: 11.6854, lng: 76.132, source: 'india_directory' },
  { name: 'Puducherry', displayName: 'Puducherry (Pondicherry)', state: 'Puducherry', district: 'Puducherry', lat: 11.9416, lng: 79.8083, source: 'india_directory' },
  { name: 'Ooty', displayName: 'Ooty (Udhagamandalam), Tamil Nadu', state: 'Tamil Nadu', district: 'Nilgiris', lat: 11.4102, lng: 76.695, source: 'india_directory' },
  { name: 'Kodaikanal', displayName: 'Kodaikanal, Tamil Nadu', state: 'Tamil Nadu', district: 'Dindigul', lat: 10.2381, lng: 77.4892, source: 'india_directory' },
  { name: 'Madurai', displayName: 'Madurai, Tamil Nadu', state: 'Tamil Nadu', district: 'Madurai', lat: 9.9252, lng: 78.1198, source: 'india_directory' },
  { name: 'Chennai', displayName: 'Chennai, Tamil Nadu', state: 'Tamil Nadu', district: 'Chennai', lat: 13.0827, lng: 80.2707, source: 'india_directory' },
  { name: 'Hyderabad', displayName: 'Hyderabad, Telangana', state: 'Telangana', district: 'Hyderabad', lat: 17.385, lng: 78.4867, source: 'india_directory' },
  { name: 'Visakhapatnam', displayName: 'Visakhapatnam & Araku, Andhra Pradesh', state: 'Andhra Pradesh', district: 'Visakhapatnam', lat: 17.6868, lng: 83.2185, source: 'india_directory' },
  { name: 'Bengaluru', displayName: 'Bengaluru, Karnataka', state: 'Karnataka', district: 'Bengaluru Urban', lat: 12.9716, lng: 77.5946, source: 'india_directory' },
  { name: 'Coorg', displayName: 'Coorg (Kodagu), Karnataka', state: 'Karnataka', district: 'Kodagu', lat: 12.3375, lng: 75.8069, source: 'india_directory' },
  { name: 'Hampi', displayName: 'Hampi, Karnataka', state: 'Karnataka', district: 'Vijayanagara', lat: 15.335, lng: 76.46, source: 'india_directory' },
  { name: 'Mysuru', displayName: 'Mysuru, Karnataka', state: 'Karnataka', district: 'Mysuru', lat: 12.2958, lng: 76.6394, source: 'india_directory' },
  { name: 'Gokarna', displayName: 'Gokarna, Karnataka', state: 'Karnataka', district: 'Uttara Kannada', lat: 14.5479, lng: 74.3188, source: 'india_directory' },
  { name: 'Darjeeling', displayName: 'Darjeeling, West Bengal', state: 'West Bengal', district: 'Darjeeling', lat: 27.041, lng: 88.2663, source: 'india_directory' },
  { name: 'Kolkata', displayName: 'Kolkata, West Bengal', state: 'West Bengal', district: 'Kolkata', lat: 22.5726, lng: 88.3639, source: 'india_directory' },
  { name: 'Shillong', displayName: 'Shillong & Cherrapunji, Meghalaya', state: 'Meghalaya', district: 'East Khasi Hills', lat: 25.5788, lng: 91.8933, source: 'india_directory' },
  { name: 'Gangtok', displayName: 'Gangtok, Sikkim', state: 'Sikkim', district: 'East Sikkim', lat: 27.3314, lng: 88.6138, source: 'india_directory' },
  { name: 'Kaziranga', displayName: 'Kaziranga, Assam', state: 'Assam', district: 'Golaghat', lat: 26.5775, lng: 93.1711, source: 'india_directory' },
  { name: 'Tawang', displayName: 'Tawang, Arunachal Pradesh', state: 'Arunachal Pradesh', district: 'Tawang', lat: 27.5861, lng: 91.8594, source: 'india_directory' },
  { name: 'Puri', displayName: 'Puri & Konark, Odisha', state: 'Odisha', district: 'Puri', lat: 19.8135, lng: 85.8312, source: 'india_directory' },
  { name: 'Port Blair', displayName: 'Sri Vijaya Puram (Andaman Islands)', state: 'Andaman & Nicobar', district: 'South Andaman', lat: 11.6234, lng: 92.7265, source: 'india_directory' },
];

// Simple in-memory caches to keep external API calls fast and respectful
const autocompleteCache = new Map<string, { ts: number; items: IndiaPlaceSuggestion[] }>();
const discoverCache = new Map<string, { ts: number; center: { lat: number; lng: number; label: string }; places: RealWorldPlace[] }>();
const CACHE_TTL_MS = 1000 * 60 * 10; // 10 minutes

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

  // Merge portal + directory matches first
  const merged = new Map<string, IndiaPlaceSuggestion>();
  for (const item of [...portalPlaces, ...PAN_INDIA_PLACES]) {
    if (!clean || item.name.toLowerCase().includes(qLower) || item.displayName.toLowerCase().includes(qLower) || item.state.toLowerCase().includes(qLower)) {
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

  // Live OpenStreetMap Nominatim lookup restricted to India (countrycodes=in)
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
  >(url, 3200);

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
    // Default India center (New Delhi / Central India fallback)
    targetLat = 26.9124;
    targetLng = 75.7873;
    targetLabel = 'Jaipur, Rajasthan';
  }

  const cacheKey = `${targetLat.toFixed(2)},${targetLng.toFixed(2)}`;
  const cached = discoverCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return { center: { lat: targetLat, lng: targetLng, label: targetLabel }, places: cached.places };
  }

  // Parallel live calls: Wikipedia GeoSearch + OpenStreetMap Overpass around target coordinates
  const wikiGeoUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gsradius=10000&gslimit=12&gscoord=${targetLat}|${targetLng}&format=json`;
  const overpassQuery = `[out:json][timeout:4];(node["tourism"~"attraction|museum|viewpoint|guest_house"](around:10000,${targetLat},${targetLng});node["historic"~"monument|temple|fort|palace|ruins"](around:10000,${targetLat},${targetLng}););out body 12;`;
  const overpassUrl = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`;

  const [wikiGeo, overpassData] = await Promise.all([
    fetchJsonWithTimeout<{
      query?: { geosearch?: Array<{ pageid: number; title: string; lat: number; lon: number; dist: number }> };
    }>(wikiGeoUrl, 4500),
    fetchJsonWithTimeout<{
      elements?: Array<{
        id: number;
        lat: number;
        lon: number;
        tags?: Record<string, string>;
      }>;
    }>(overpassUrl, 4500),
  ]);

  const results: RealWorldPlace[] = [];
  const seenNames = new Set<string>();

  // Enrich Wikipedia GeoSearch pageids with real extracts & images in a single batched call
  const geoHits = wikiGeo?.query?.geosearch || [];
  if (geoHits.length > 0) {
    const pageIds = geoHits.map((g) => g.pageid).join('|');
    const detailsUrl = `https://en.wikipedia.org/w/api.php?action=query&pageids=${pageIds}&prop=extracts|pageimages|info&inprop=url&exintro=1&explaintext=1&exsentences=2&pithumbsize=640&format=json`;
    const details = await fetchJsonWithTimeout<{
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title: string;
            extract?: string;
            fullurl?: string;
            thumbnail?: { source: string };
          }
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
          `Verified real-world landmark near ${targetLabel} (${(hit.dist / 1000).toFixed(1)} km from center).`,
        image_url: page?.thumbnail?.source,
        external_url: page?.fullurl || `https://en.wikipedia.org/?curid=${hit.pageid}`,
        source: 'wikipedia_live',
      });
    }
  }

  // Merge Overpass real-world POIs (homestays, temples, viewpoints, museums, forts)
  const elements = overpassData?.elements || [];
  for (const el of elements) {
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
