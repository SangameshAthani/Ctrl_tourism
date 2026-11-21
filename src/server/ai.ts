import { GoogleGenAI, Type } from '@google/genai';
import { db } from './db.ts';

export function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getGeminiClient(): GoogleGenAI | null {
  return createGeminiClient();
}

export function extractGeminiErrorMessage(err: unknown, fallback = 'Gemini service error.'): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err || fallback);

  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.code === 429 || parsed?.error?.status === 'RESOURCE_EXHAUSTED') {
      return 'Gemini API quota temporarily exceeded (429). Please retry shortly or update your Gemini API quota.';
    }
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // not JSON
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'Gemini API quota temporarily exceeded (429). Please retry shortly or update your Gemini API quota.';
  }
  return raw || fallback;
}

export interface ItineraryInput {
  originLocation?: string;
  destination: string;
  startDate: string;
  endDate: string;
  budgetInr: number;
  travelers: number;
  interests: string[];
}

export async function generateSmartItinerary(input: ItineraryInput) {
  const listings = db
    .prepare(
      `SELECT l.id, l.title, l.listing_type, l.location, l.price_per_unit, l.price_unit, l.rating_avg
       FROM listings l
       WHERE l.is_active = 1 AND l.is_verified = 1
       ORDER BY CASE WHEN LOWER(l.location) LIKE LOWER(?) THEN 0 ELSE 1 END, l.rating_avg DESC
       LIMIT 8`
    )
    .all(`%${input.destination}%`) as Array<{
      id: number;
      title: string;
      listing_type: string;
      location: string;
      price_per_unit: number;
      price_unit: string;
      rating_avg: number;
    }>;

  const start = new Date(input.startDate);
  const end = new Date(input.endDate);
  const dayDiff = Math.max(1, Math.min(7, Math.round((end.getTime() - start.getTime()) / 86400000) + 1 || 3));
  const originText = input.originLocation?.trim() ? `travelling from ${input.originLocation.trim()} ` : '';

  const ai = getGeminiClient();
  if (ai) {
    try {
      const prompt = `Create a practical ${dayDiff}-day local tourism itinerary ${originText}to ${input.destination} for ${input.travelers} travellers with a total budget of INR ${input.budgetInr}.
Interests: ${input.interests.join(', ')}.
Available verified local listings in our portal you may suggest if matching ${input.destination}:
${listings.map((l) => `- ID ${l.id}: ${l.title} (${l.listing_type} in ${l.location}, INR ${l.price_per_unit}/${l.price_unit})`).join('\n')}

Provide realistic day-by-day activities (including arrival travel from ${input.originLocation || 'origin city'} on Day 1), authentic local homestay/cuisine/cultural suggestions for ${input.destination}, and an itemized expense breakdown in INR staying close to the budget.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a knowledgeable sustainable local travel planner. Return concise, grounded, realistic schedules with authentic local food, cultural workshops, and community homestays for any destination the user chooses.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            required: ['summary', 'days', 'expenseBreakdown', 'localTip'],
            properties: {
              summary: { type: Type.STRING },
              recommendedListingIds: {
                type: Type.ARRAY,
                items: { type: Type.INTEGER },
              },
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ['dayNumber', 'title', 'morning', 'afternoon', 'evening', 'estimatedDayCostInr'],
                  properties: {
                    dayNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    morning: { type: Type.STRING },
                    afternoon: { type: Type.STRING },
                    evening: { type: Type.STRING },
                    estimatedDayCostInr: { type: Type.NUMBER },
                  },
                },
              },
              expenseBreakdown: {
                type: Type.OBJECT,
                required: ['accommodationInr', 'guidesAndActivitiesInr', 'localCuisineInr', 'localTransportInr', 'totalEstimatedInr'],
                properties: {
                  accommodationInr: { type: Type.NUMBER },
                  guidesAndActivitiesInr: { type: Type.NUMBER },
                  localCuisineInr: { type: Type.NUMBER },
                  localTransportInr: { type: Type.NUMBER },
                  totalEstimatedInr: { type: Type.NUMBER },
                },
              },
              localTip: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      if (parsed && Array.isArray(parsed.days) && parsed.days.length > 0) {
        const accommodationInr = Number(parsed.expenseBreakdown?.accommodationInr ?? Math.round(input.budgetInr * 0.45));
        const guidesAndActivitiesInr = Number(parsed.expenseBreakdown?.guidesAndActivitiesInr ?? Math.round(input.budgetInr * 0.25));
        const localCuisineInr = Number(parsed.expenseBreakdown?.localCuisineInr ?? Math.round(input.budgetInr * 0.18));
        const localTransportInr = Number(parsed.expenseBreakdown?.localTransportInr ?? Math.round(input.budgetInr * 0.12));
        return {
          source: 'gemini',
          summary:
            parsed.summary ||
            `A ${dayDiff}-day sustainable itinerary${originText ? ` ${originText.trim()}` : ''} to ${input.destination} for ${input.travelers} travellers.`,
          recommendedListingIds: Array.isArray(parsed.recommendedListingIds) ? parsed.recommendedListingIds : [],
          days: parsed.days,
          expenseBreakdown: {
            accommodationInr,
            guidesAndActivitiesInr,
            localCuisineInr,
            localTransportInr,
            totalEstimatedInr: Number(
              parsed.expenseBreakdown?.totalEstimatedInr ??
                accommodationInr + guidesAndActivitiesInr + localCuisineInr + localTransportInr
            ),
          },
          localTip:
            parsed.localTip ||
            `Book local homestays and certified guides in ${input.destination} directly to support community hosts.`,
          matchedListings: listings.filter((l) => (parsed.recommendedListingIds || []).includes(l.id)),
        };
      }
    } catch (err) {
      console.warn('Gemini itinerary fallback activated:', err instanceof Error ? err.message : err);
    }
  }

  // Deterministic grounded itinerary fallback supporting any user-chosen origin and destination
  const destMatches = listings.filter((l) => l.location.toLowerCase().includes(input.destination.toLowerCase()));
  const homestay = destMatches.find((l) => l.listing_type === 'homestay');
  const guide = destMatches.find((l) => l.listing_type === 'guide');
  const cultural = destMatches.find((l) => l.listing_type === 'cultural');
  const fromLabel = input.originLocation?.trim() ? ` from ${input.originLocation.trim()}` : '';

  const days = Array.from({ length: dayDiff }, (_, idx) => {
    const dayNum = idx + 1;
    if (dayNum === 1) {
      return {
        dayNumber: 1,
        title: `Journey${fromLabel} & Arrival in ${input.destination}`,
        morning: `Depart${fromLabel} toward ${input.destination} and check in to ${homestay ? homestay.title : `a locally hosted homestay in ${input.destination}`}.`,
        afternoon: `Explore neighborhood trails, local markets, and heritage lanes around ${input.destination}.`,
        evening: `Enjoy an authentic home-cooked regional supper hosted by local residents.`,
        estimatedDayCostInr: Math.round(input.budgetInr / dayDiff),
      };
    }
    if (dayNum === 2) {
      return {
        dayNumber: 2,
        title: `Guided Heritage & Cultural Immersion in ${input.destination}`,
        morning: guide
          ? `Meet ${guide.title} for a sunrise architectural and cultural storytelling walk.`
          : `Early morning heritage walk to prominent landmarks and viewpoints in ${input.destination}.`,
        afternoon: cultural
          ? `Attend ${cultural.title} for hands-on artisan craft and regional cuisine.`
          : `Visit local artisan workshops in ${input.destination} and enjoy a traditional regional lunch.`,
        evening: `Sunset viewpoint halt followed by relaxed evening tea and local cultural music.`,
        estimatedDayCostInr: Math.round(input.budgetInr / dayDiff),
      };
    }
    return {
      dayNumber: dayNum,
      title: `Local Trails & Return${fromLabel ? ` to ${input.originLocation?.trim()}` : ''}`,
      morning: `Slow morning nature walk and hearty local breakfast in ${input.destination}.`,
      afternoon: `Pick up ethically sourced local produce, handloom crafts, or spices directly from community cooperatives.`,
      evening: `Comfortable return journey${fromLabel ? ` back to ${input.originLocation?.trim()}` : ''} with curated memories from ${input.destination}.`,
      estimatedDayCostInr: Math.round((input.budgetInr / dayDiff) * 0.8),
    };
  });

  const accommodationInr = Math.round(input.budgetInr * 0.45);
  const guidesAndActivitiesInr = Math.round(input.budgetInr * 0.25);
  const localCuisineInr = Math.round(input.budgetInr * 0.18);
  const localTransportInr = Math.round(input.budgetInr * 0.12);

  return {
    source: 'curated',
    summary: `A balanced ${dayDiff}-day sustainable itinerary${fromLabel} to ${input.destination} tailored for ${input.travelers} travellers focusing on ${input.interests.join(', ')}.`,
    recommendedListingIds: destMatches.slice(0, 3).map((l) => l.id),
    matchedListings: destMatches.slice(0, 3),
    days,
    expenseBreakdown: {
      accommodationInr,
      guidesAndActivitiesInr,
      localCuisineInr,
      localTransportInr,
      totalEstimatedInr: accommodationInr + guidesAndActivitiesInr + localCuisineInr + localTransportInr,
    },
    localTip: `Carry comfortable walking shoes, reusable water bottles, and check local transit timings between ${input.originLocation || 'your starting city'} and ${input.destination}.`,
  };
}

export async function generateRecommendations(params: {
  interests: string[];
  budgetMax: number;
  location?: string;
  historyTitles: string[];
}) {
  const candidates = db
    .prepare(
      `SELECT l.id, l.title, l.listing_type, l.category_label, l.location, l.price_per_unit, l.price_unit, l.rating_avg, l.images_json, l.subtitle
       FROM listings l
       WHERE l.is_active = 1 AND l.is_verified = 1 AND l.price_per_unit <= ?
       ORDER BY l.rating_avg DESC`
    )
    .all(Math.max(params.budgetMax || 10000, 1500)) as Array<{
      id: number;
      title: string;
      listing_type: string;
      category_label: string;
      location: string;
      price_per_unit: number;
      price_unit: string;
      rating_avg: number;
      images_json: string;
      subtitle: string;
    }>;

  const ai = getGeminiClient();
  if (ai && candidates.length > 0) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Recommend the best 3 tourism listings from the list below for a traveller interested in: ${params.interests.join(', ')}.
Preferred location: ${params.location || 'Anywhere in India'}. Max budget per unit: INR ${params.budgetMax}.
Recent bookings/searches: ${params.historyTitles.join(', ') || 'None yet'}.
Listings:
${candidates.map((c) => `ID ${c.id}: ${c.title} | ${c.listing_type} | ${c.location} | INR ${c.price_per_unit}/${c.price_unit} | ${c.subtitle}`).join('\n')}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                listingId: { type: Type.INTEGER },
                reason: { type: Type.STRING },
              },
            },
          },
        },
      });
      const picks = JSON.parse((response.text || '[]').trim()) as Array<{ listingId: number; reason: string }>;
      const enriched = picks
        .map((p) => {
          const item = candidates.find((c) => c.id === p.listingId);
          return item ? { ...item, images: JSON.parse(item.images_json || '[]'), matchReason: p.reason } : null;
        })
        .filter(Boolean);
      if (enriched.length > 0) return enriched;
    } catch (err) {
      console.warn('Gemini recommendations fallback:', err instanceof Error ? err.message : err);
    }
  }

  // Scored local fallback
  return candidates
    .map((c) => {
      let score = c.rating_avg;
      if (params.location && c.location.toLowerCase().includes(params.location.toLowerCase())) score += 2;
      for (const interest of params.interests) {
        if (`${c.title} ${c.subtitle} ${c.category_label}`.toLowerCase().includes(interest.toLowerCase())) {
          score += 1.5;
        }
      }
      return {
        ...c,
        images: JSON.parse(c.images_json || '[]'),
        matchReason: `Highly rated ${c.category_label.toLowerCase()} in ${c.location} matching your budget and travel interests.`,
        _score: score,
      };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 4);
}

export interface SearchSourceLink {
  title: string;
  uri: string;
}

export async function generateSearchGroundedInsights(input: { destination: string; query: string }) {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const prompt = `Travel Destination in India: ${input.destination}.
Traveller Question: ${input.query}
Provide clear, up-to-date, practical travel insights (seasonal weather, festival schedules, road/rail/air connectivity, permit requirements, or local highlights) grounded in current web search results.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a sustainable India travel researcher. Give factual, well-structured, concise updates with practical seasonal advice and transport details.',
      tools: [{ googleSearch: {} }],
    },
  });

  const metadata = response.candidates?.[0]?.groundingMetadata;
  const rawChunks = metadata?.groundingChunks || [];
  const seenUris = new Set<string>();
  const sources: SearchSourceLink[] = [];

  for (const chunk of rawChunks) {
    const uri = chunk.web?.uri;
    if (uri && !seenUris.has(uri)) {
      seenUris.add(uri);
      sources.push({
        title: chunk.web?.title || uri,
        uri,
      });
    }
  }

  return {
    source: 'gemini_search',
    answer: (response.text || '').trim(),
    webSearchQueries: metadata?.webSearchQueries || [],
    sources,
  };
}

export interface MapsGroundedPlace {
  title: string;
  uri: string;
  placeId?: string;
  reviewSnippets: string[];
}

export async function generateMapsGroundedInsights(input: {
  destination: string;
  query: string;
  lat?: number;
  lng?: number;
}) {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const hasCoords =
    typeof input.lat === 'number' &&
    typeof input.lng === 'number' &&
    Number.isFinite(input.lat) &&
    Number.isFinite(input.lng);

  const prompt = `Destination / Area in India: ${input.destination}.
Request: ${input.query}
Recommend authentic local landmarks, traditional eateries, scenic viewpoints, or heritage craft hubs near this area using Google Maps places data. Format cleanly in Markdown.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are an India local geography and hospitality concierge. Recommend real places grounded in Google Maps results, including why locals love them and visiting tips.',
      tools: [{ googleMaps: {} }],
      ...(hasCoords
        ? {
            toolConfig: {
              retrievalConfig: {
                latLng: {
                  latitude: input.lat!,
                  longitude: input.lng!,
                },
              },
            },
          }
        : {}),
    },
  });

  const metadata = response.candidates?.[0]?.groundingMetadata;
  const rawChunks = metadata?.groundingChunks || [];
  const seenUris = new Set<string>();
  const places: MapsGroundedPlace[] = [];

  for (const chunk of rawChunks) {
    const maps = chunk.maps;
    if (!maps?.uri || seenUris.has(maps.uri)) continue;
    seenUris.add(maps.uri);

    const snippetsRaw = maps.placeAnswerSources?.reviewSnippets || maps.placeAnswerSources?.reviewSnippet || [];
    const reviewSnippets = snippetsRaw
      .map((s) => {
        const text = (s.review || s.title || '').trim();
        if (!text) return '';
        const author = s.authorAttribution?.displayName ? ` — ${s.authorAttribution.displayName}` : '';
        return `${text}${author}`;
      })
      .filter(Boolean)
      .slice(0, 3);

    places.push({
      title: maps.title || 'Google Maps Place',
      uri: maps.uri,
      placeId: maps.placeId,
      reviewSnippets,
    });
  }

  return {
    source: 'gemini_maps',
    answer: (response.text || '').trim(),
    places,
  };
}

