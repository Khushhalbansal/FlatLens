import { classifyIndianPoi, deduplicatePois } from "./poi-classifier";
import type {
  CityName,
  CommuteReality,
  GeoPoint,
  LocationConfidence,
  NearbyPOI,
  POICategory,
  TelemetrySnapshot,
} from "./types";

export const CITY_ANCHORS: Record<CityName, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  "Delhi NCR": { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Pune: { lat: 18.5204, lng: 73.8567 },
};

const CITY_STATES: Record<CityName, string> = {
  Bengaluru: "Karnataka",
  Mumbai: "Maharashtra",
  "Delhi NCR": "Delhi NCR",
  Hyderabad: "Telangana",
  Pune: "Maharashtra",
};

// Known locality & tech-park fallback coordinates when Nominatim rate-limits or query is noisy
const KNOWN_HUBS: Array<{ pattern: RegExp; lat: number; lng: number; label: string }> = [
  { pattern: /prestige shantiniketan|hoodi/i, lat: 12.9901, lng: 77.7279, label: "Prestige Shantiniketan, Whitefield" },
  { pattern: /brigade metropolis|mahadevapura|garudacharpalya/i, lat: 12.9912, lng: 77.6987, label: "Brigade Metropolis, Mahadevapura" },
  { pattern: /sobha dream acres|panathur|varthur|balagere/i, lat: 12.9389, lng: 77.7052, label: "Panathur / Varthur, Bengaluru" },
  { pattern: /prestige lakeside habitat/i, lat: 12.9435, lng: 77.7438, label: "Prestige Lakeside Habitat, Varthur" },
  { pattern: /godrej air/i, lat: 12.9918, lng: 77.7161, label: "Godrej Air, Hoodi" },
  { pattern: /whitefield|itpl|kadugodi/i, lat: 12.9698, lng: 77.75, label: "Whitefield, Bengaluru" },
  { pattern: /bagmane tech park|cv raman nagar/i, lat: 12.9795, lng: 77.6606, label: "Bagmane Tech Park, CV Raman Nagar" },
  { pattern: /embassy golflinks|domlur/i, lat: 12.9507, lng: 77.6435, label: "Embassy GolfLinks, Domlur" },
  { pattern: /indiranagar|100 feet road/i, lat: 12.9784, lng: 77.6408, label: "Indiranagar, Bengaluru" },
  { pattern: /koramangala/i, lat: 12.9352, lng: 77.6245, label: "Koramangala, Bengaluru" },
  { pattern: /bellandur|ecospace|ecoworld/i, lat: 12.9279, lng: 77.6762, label: "Bellandur / ORR, Bengaluru" },
  { pattern: /hsr layout|\bhsr\b/i, lat: 12.9121, lng: 77.6446, label: "HSR Layout, Bengaluru" },
  { pattern: /marathahalli/i, lat: 12.9592, lng: 77.6974, label: "Marathahalli, Bengaluru" },
  { pattern: /manyata|hebbal/i, lat: 13.0458, lng: 77.6203, label: "Manyata / Hebbal, Bengaluru" },
  { pattern: /electronic city/i, lat: 12.8452, lng: 77.6602, label: "Electronic City, Bengaluru" },
  { pattern: /60\s*feet\s*road.*bhayandar|bhayandar.*60\s*feet/i, lat: 19.3001, lng: 72.8524, label: "60 Feet Road, Bhayandar West" },
  { pattern: /bhayandar west|bhayander west/i, lat: 19.3005, lng: 72.8495, label: "Bhayandar West, Mira-Bhayandar" },
  { pattern: /bhayandar east|bhayander east/i, lat: 19.3075, lng: 72.8615, label: "Bhayandar East, Mira-Bhayandar" },
  { pattern: /bhayandar|bhayander/i, lat: 19.3012, lng: 72.8517, label: "Bhayandar, Mira-Bhayandar" },
  { pattern: /mira road/i, lat: 19.2813, lng: 72.8562, label: "Mira Road, Mira-Bhayandar" },
  { pattern: /vasai/i, lat: 19.3919, lng: 72.8397, label: "Vasai, MMR" },
  { pattern: /virar/i, lat: 19.4559, lng: 72.8114, label: "Virar, MMR" },
  { pattern: /dahisar/i, lat: 19.2494, lng: 72.8596, label: "Dahisar, Mumbai" },
  { pattern: /borivali/i, lat: 19.2307, lng: 72.8567, label: "Borivali, Mumbai" },
  { pattern: /kandivali/i, lat: 19.2045, lng: 72.8513, label: "Kandivali, Mumbai" },
  { pattern: /malad/i, lat: 19.1874, lng: 72.8484, label: "Malad, Mumbai" },
  { pattern: /goregaon/i, lat: 19.1663, lng: 72.8526, label: "Goregaon, Mumbai" },
  { pattern: /powai|hiranandani/i, lat: 19.1176, lng: 72.906, label: "Powai, Mumbai" },
  { pattern: /lodha amara|kolshet|\bthane\b/i, lat: 19.2183, lng: 72.9781, label: "Thane, MMR" },
  { pattern: /vashi/i, lat: 19.0771, lng: 72.9986, label: "Vashi, Navi Mumbai" },
  { pattern: /kharghar/i, lat: 19.0473, lng: 73.0699, label: "Kharghar, Navi Mumbai" },
  { pattern: /navi mumbai|nerul|seawoods|airoli/i, lat: 19.033, lng: 73.0297, label: "Navi Mumbai" },
  { pattern: /bandra|bkc/i, lat: 19.0607, lng: 72.8634, label: "Bandra / BKC, Mumbai" },
  { pattern: /andheri/i, lat: 19.1136, lng: 72.8697, label: "Andheri, Mumbai" },
  { pattern: /chembur/i, lat: 19.0522, lng: 72.9005, label: "Chembur, Mumbai" },
  { pattern: /ghatkopar/i, lat: 19.086, lng: 72.909, label: "Ghatkopar, Mumbai" },
  { pattern: /mulund/i, lat: 19.1726, lng: 72.9425, label: "Mulund, Mumbai" },
  { pattern: /lower parel|worli/i, lat: 18.9977, lng: 72.8376, label: "Lower Parel, Mumbai" },
  { pattern: /dlf capital greens|moti nagar/i, lat: 28.6591, lng: 77.1489, label: "DLF Capital Greens, Moti Nagar" },
  { pattern: /connaught place/i, lat: 28.6315, lng: 77.2167, label: "Connaught Place, New Delhi" },
  { pattern: /cyber hub|cyber city|dlf phase/i, lat: 28.495, lng: 77.0895, label: "DLF Cyber City, Gurugram" },
  { pattern: /sohna road|sector 49|gurugram|gurgaon/i, lat: 28.4189, lng: 77.0438, label: "Gurugram, Delhi NCR" },
  { pattern: /greater noida/i, lat: 28.4744, lng: 77.504, label: "Greater Noida, NCR" },
  { pattern: /noida|indirapuram/i, lat: 28.6279, lng: 77.3649, label: "Noida / Indirapuram, NCR" },
  { pattern: /dwarka/i, lat: 28.5921, lng: 77.046, label: "Dwarka, New Delhi" },
  { pattern: /my home bhooja|raidurg/i, lat: 17.4342, lng: 78.3749, label: "My Home Bhooja, Raidurg" },
  { pattern: /prestige high fields|nanakramguda|financial district|gachibowli/i, lat: 17.4203, lng: 78.3422, label: "Financial District / Gachibowli, Hyderabad" },
  { pattern: /aparna sarovar|nallagandla/i, lat: 17.4666, lng: 78.3081, label: "Nallagandla, Hyderabad" },
  { pattern: /rainbow vistas|kukatpally/i, lat: 17.4799, lng: 78.3991, label: "Kukatpally, Hyderabad" },
  { pattern: /hitec|madhapur|mindspace|kondapur/i, lat: 17.4435, lng: 78.3772, label: "HITEC City, Hyderabad" },
  { pattern: /blue ridge|hinjewadi/i, lat: 18.5793, lng: 73.7389, label: "Hinjewadi, Pune" },
  { pattern: /amanora|magarpatta|hadapsar/i, lat: 18.5196, lng: 73.9383, label: "Hadapsar / Magarpatta, Pune" },
  { pattern: /kharadi|gera world|eon it park/i, lat: 18.5538, lng: 73.9477, label: "Kharadi, Pune" },
  { pattern: /wakad|baner/i, lat: 18.5987, lng: 73.7688, label: "Wakad / Baner, Pune" },
  { pattern: /viman nagar|koregaon park|kalyani nagar/i, lat: 18.5679, lng: 73.9143, label: "Viman Nagar / Kalyani Nagar, Pune" },
];

// Regional verified transit & hospital fallback anchors when Overpass times out on busy Indian tiles
const REGIONAL_POIS: NearbyPOI[] = [
  { id: "fb-hoodi-m", name: "Hoodi Metro Station", category: "metro", distanceMeters: 0, lat: 12.9889, lng: 77.7114 },
  { id: "fb-garuda-m", name: "Garudacharpalya Metro", category: "metro", distanceMeters: 0, lat: 12.9935, lng: 77.7037 },
  { id: "fb-kadugodi-m", name: "Whitefield (Kadugodi) Metro", category: "metro", distanceMeters: 0, lat: 12.9958, lng: 77.7574 },
  { id: "fb-indira-m", name: "Indiranagar Metro Station", category: "metro", distanceMeters: 0, lat: 12.9783, lng: 77.6407 },
  { id: "fb-manipal-wf", name: "Manipal Hospital Whitefield", category: "hospital", distanceMeters: 0, lat: 12.9847, lng: 77.7289 },
  { id: "fb-manipal-or", name: "Manipal Hospital Old Airport Rd", category: "hospital", distanceMeters: 0, lat: 12.9585, lng: 77.6491 },
  { id: "fb-sakra", name: "Sakra World Hospital", category: "hospital", distanceMeters: 0, lat: 12.9277, lng: 77.6801 },
  { id: "fb-bhayandar-r", name: "Bhayandar Railway Station (Western Line)", category: "railway", subType: "Railway Station", distanceMeters: 0, lat: 19.3114, lng: 72.8527 },
  { id: "fb-miraroad-r", name: "Mira Road Railway Station", category: "railway", subType: "Railway Station", distanceMeters: 0, lat: 19.281, lng: 72.856 },
  { id: "fb-bhaktivedanta-h", name: "Bhaktivedanta Hospital Mira Road", category: "hospital", subType: "Hospital", distanceMeters: 0, lat: 19.2846, lng: 72.8755 },
  { id: "fb-maxus-mall", name: "Maxus Mall Bhayandar West", category: "mall", subType: "Shopping Mall", distanceMeters: 0, lat: 19.3029, lng: 72.8439 },
  { id: "fb-dmart-bhayandar", name: "DMart Bhayandar West", category: "supermarket", subType: "DMart / Chain Supermarket", distanceMeters: 0, lat: 19.2974, lng: 72.8454 },
  { id: "fb-nazareth-sch", name: "Our Lady of Nazareth High School", category: "school", subType: "High School (K-10 / K-12)", distanceMeters: 0, lat: 19.3022, lng: 72.8471 },
  { id: "fb-tunga-h", name: "Wockhardt / Tunga Hospital Mira-Bhayandar", category: "hospital", distanceMeters: 0, lat: 19.2869, lng: 72.8691 },
  { id: "fb-hiranandani-h", name: "Dr. L H Hiranandani Hospital", category: "hospital", distanceMeters: 0, lat: 19.1207, lng: 72.9173 },
  { id: "fb-sevenhills-h", name: "SevenHills Hospital Andheri", category: "hospital", distanceMeters: 0, lat: 19.1181, lng: 72.8781 },
  { id: "fb-sakinaka-m", name: "Saki Naka Metro Station", category: "metro", distanceMeters: 0, lat: 19.1038, lng: 72.8879 },
  { id: "fb-moti-m", name: "Moti Nagar Metro Station", category: "metro", distanceMeters: 0, lat: 28.6578, lng: 77.1425 },
  { id: "fb-kirti-m", name: "Kirti Nagar Metro Station", category: "metro", distanceMeters: 0, lat: 28.6558, lng: 77.1506 },
  { id: "fb-apollo-spec", name: "Apollo Spectra Karampura", category: "hospital", distanceMeters: 0, lat: 28.6604, lng: 77.1476 },
  { id: "fb-raidurg-m", name: "Raidurg Metro Station", category: "metro", distanceMeters: 0, lat: 17.4422, lng: 78.3774 },
  { id: "fb-hitec-m", name: "HITEC City Metro Station", category: "metro", distanceMeters: 0, lat: 17.4488, lng: 78.3832 },
  { id: "fb-medicover-h", name: "Medicover Hospitals Madhapur", category: "hospital", distanceMeters: 0, lat: 17.4461, lng: 78.3816 },
  { id: "fb-ruby-hinj", name: "Ruby Hall Clinic Hinjewadi", category: "hospital", distanceMeters: 0, lat: 18.5912, lng: 73.7448 },
  { id: "fb-columbia-kh", name: "Manipal Hospital Kharadi", category: "hospital", distanceMeters: 0, lat: 18.5554, lng: 73.9371 },
  { id: "fb-ramwadi-m", name: "Ramwadi Metro Station", category: "metro", distanceMeters: 0, lat: 18.5567, lng: 73.9146 },
];

const PEAK_MULTIPLIERS: Record<CityName, number> = {
  Bengaluru: 1.95,
  Mumbai: 1.8,
  "Delhi NCR": 1.65,
  Hyderabad: 1.55,
  Pune: 1.65,
};

function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const c =
    s1 * s1 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      s2 *
      s2;
  return 2 * R * Math.asin(Math.sqrt(c));
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "FlatLens-RealEstate-TruthLayer/1.0",
        Accept: "application/json",
      },
      next: { revalidate: 300 },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function getGoogleMapsKey(): string {
  return process.env.GOOGLE_MAPS_API_KEY?.trim() || "";
}

function buildGoogleMapsPlaceUrl(name: string, lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}%20${lat.toFixed(5)},${lng.toFixed(5)}`;
}

async function fetchGoogleNearbyPlaces(
  point: GeoPoint,
  googleKey: string
): Promise<NearbyPOI[]> {
  interface GooglePlaceV1 {
    id?: string;
    displayName?: { text?: string };
    location?: { latitude?: number; longitude?: number };
    types?: string[];
    primaryType?: string;
    googleMapsUri?: string;
  }

  const mapGoogleTypes = (
    primary: string | undefined,
    types: string[] = []
  ): POICategory | null => {
    const all = [primary || "", ...types].map((t) => t.toLowerCase());
    if (all.some((t) => t === "subway_station" || t === "light_rail_station")) {
      return "metro";
    }
    if (all.some((t) => t === "train_station" || t === "transit_station")) {
      return "railway";
    }
    if (all.some((t) => t === "bus_station" || t === "bus_stop")) return "bus";
    if (all.some((t) => t === "shopping_mall")) return "mall";
    if (all.some((t) => t === "market")) return "market";
    if (all.some((t) => t === "supermarket" || t === "grocery_store" || t === "department_store")) {
      return "supermarket";
    }
    if (all.some((t) => t === "hospital")) return "hospital";
    if (all.some((t) => t === "pharmacy" || t === "drugstore")) return "pharmacy";
    if (all.some((t) => t === "school" || t === "primary_school" || t === "secondary_school" || t === "preschool")) {
      return "school";
    }
    if (all.some((t) => t === "university")) return "college";
    if (all.some((t) => t === "police")) return "police";
    if (all.some((t) => t === "park")) return "park";
    return null;
  };

  const groups: Array<{ types: string[]; radius: number; maxResultCount: number }> = [
    { types: ["train_station", "subway_station", "transit_station", "bus_station"], radius: 4200, maxResultCount: 12 },
    { types: ["shopping_mall", "supermarket", "grocery_store", "department_store"], radius: 3600, maxResultCount: 14 },
    { types: ["hospital", "pharmacy", "school", "park"], radius: 3200, maxResultCount: 15 },
  ];

  const results: NearbyPOI[] = [];
  await Promise.all(
    groups.map(async (grp) => {
      try {
        const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
          method: "POST",
          signal: AbortSignal.timeout(4500),
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": googleKey,
            "X-Goog-FieldMask":
              "places.id,places.displayName,places.location,places.types,places.primaryType,places.googleMapsUri",
          },
          body: JSON.stringify({
            includedTypes: grp.types,
            maxResultCount: grp.maxResultCount,
            rankPreference: "DISTANCE",
            locationRestriction: {
              circle: {
                center: { latitude: point.lat, longitude: point.lng },
                radius: grp.radius,
              },
            },
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as { places?: GooglePlaceV1[] };
        for (const p of json.places || []) {
          const lat = p.location?.latitude;
          const lng = p.location?.longitude;
          const name = p.displayName?.text?.trim();
          if (!name || typeof lat !== "number" || typeof lng !== "number") continue;
          const rawCat = mapGoogleTypes(p.primaryType, p.types);
          if (!rawCat) continue;
          const distanceMeters = Math.round(haversineKm(point, { lat, lng, label: "" }) * 1000);
          const classified = classifyIndianPoi({
            name,
            sourceCategory: rawCat,
            rawCategoryHint: [p.primaryType || "", ...(p.types || [])].join(" "),
            lat,
            lng,
            distanceMeters,
            googleMapsUrl: p.googleMapsUri || buildGoogleMapsPlaceUrl(name, lat, lng),
            idPrefix: "gmaps",
          });
          if (classified) results.push(classified);
        }
      } catch {
        // Ignore single group failure
      }
    })
  );

  if (results.length > 0) return results;

  // Fallback to Legacy Google Places Nearby Search if only legacy Places API is enabled on the key
  try {
    const legacyUrl = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${point.lat},${point.lng}&rankby=distance&type=transit_station&key=${encodeURIComponent(
      googleKey
    )}`;
    const legacyShopUrl = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${point.lat},${point.lng}&rankby=distance&type=shopping_mall&key=${encodeURIComponent(
      googleKey
    )}`;
    const legacyHospUrl = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${point.lat},${point.lng}&rankby=distance&type=hospital&key=${encodeURIComponent(
      googleKey
    )}`;
    const [tr, sh, ho] = await Promise.all([
      fetchJsonWithTimeout<{ results?: Array<{ place_id: string; name: string; types?: string[]; geometry?: { location?: { lat: number; lng: number } } }> }>(legacyUrl, 4000),
      fetchJsonWithTimeout<{ results?: Array<{ place_id: string; name: string; types?: string[]; geometry?: { location?: { lat: number; lng: number } } }> }>(legacyShopUrl, 4000),
      fetchJsonWithTimeout<{ results?: Array<{ place_id: string; name: string; types?: string[]; geometry?: { location?: { lat: number; lng: number } } }> }>(legacyHospUrl, 4000),
    ]);
    for (const [list, fallbackCat] of [
      [tr?.results || [], "metro"] as const,
      [sh?.results || [], "mall"] as const,
      [ho?.results || [], "hospital"] as const,
    ]) {
      for (const item of list.slice(0, 6)) {
        const lat = item.geometry?.location?.lat;
        const lng = item.geometry?.location?.lng;
        if (!item.name || typeof lat !== "number" || typeof lng !== "number") continue;
        const distanceMeters = Math.round(haversineKm(point, { lat, lng, label: "" }) * 1000);
        results.push({
          id: `gmaps-leg-${fallbackCat}-${item.place_id}`,
          name: item.name,
          category: fallbackCat,
          distanceMeters,
          walkMinutes: Math.max(1, Math.round(((distanceMeters / 1000) / 4.5) * 60)),
          autoMinutes: Math.max(2, Math.round(((distanceMeters / 1000) / 18) * 60) + 1),
          lat,
          lng,
          googleMapsUrl: `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(item.place_id)}`,
        });
      }
    }
  } catch {
    // Fall through to ArcGIS/OSM fallback
  }

  return results;
}

export async function resolveExactListingPoint(
  coords: { lat: number; lng: number },
  fallbackLabel: string,
  city: CityName
): Promise<{ point: GeoPoint; live: boolean; confidence: LocationConfidence }> {
  const googleKey = getGoogleMapsKey();
  if (googleKey) {
    const gRevUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${coords.lat},${coords.lng}&key=${encodeURIComponent(
      googleKey
    )}`;
    const gRev = await fetchJsonWithTimeout<{
      status?: string;
      results?: Array<{ formatted_address?: string }>;
    }>(gRevUrl, 3200);
    const addr = gRev?.results?.[0]?.formatted_address;
    if (addr) {
      return {
        point: {
          lat: coords.lat,
          lng: coords.lng,
          label: addr.split(",").slice(0, 3).join(", "),
        },
        live: true,
        confidence: "EXACT_BUILDING_GPS",
      };
    }
  }

  const arcRevUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=json&location=${coords.lng.toFixed(5)},${coords.lat.toFixed(5)}`;
  const arcRev = await fetchJsonWithTimeout<{
    address?: {
      Match_addr?: string;
      Neighborhood?: string;
      District?: string;
      City?: string;
      ShortLabel?: string;
    };
  }>(arcRevUrl, 3000);

  const rawParts = [
    arcRev?.address?.Neighborhood || fallbackLabel,
    arcRev?.address?.District || arcRev?.address?.City,
  ].filter((x): x is string => Boolean(x && x.trim().length > 1));

  const seenTokens = new Set<string>();
  const dedupedTokens: string[] = [];
  for (const part of rawParts) {
    for (const seg of part.split(",")) {
      const cleanSeg = seg.trim();
      if (cleanSeg.length <= 1) continue;
      if (/^(?:india|maharashtra|karnataka|telangana|haryana|delhi|tamil nadu|uttar pradesh|west bengal|gujarat|rajasthan)$/i.test(cleanSeg)) {
        continue;
      }
      const norm = cleanSeg.toLowerCase();
      if (seenTokens.has(norm)) continue;
      seenTokens.add(norm);
      dedupedTokens.push(cleanSeg);
    }
  }

  const label = dedupedTokens.length > 0 ? dedupedTokens.join(", ") : fallbackLabel || `${city}`;

  return {
    point: {
      lat: coords.lat,
      lng: coords.lng,
      label,
    },
    live: true,
    confidence: "EXACT_BUILDING_GPS",
  };
}

async function tryFirecrawlAddressRefine(query: string, city: CityName): Promise<string | null> {
  const fcKey = process.env.FIRECRAWL_API_KEY?.trim();
  if (!fcKey || query.length < 4) return null;
  try {
    const res = await fetch("https://api.firecrawl.dev/v2/search", {
      method: "POST",
      signal: AbortSignal.timeout(3800),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fcKey}`,
      },
      body: JSON.stringify({
        query: `${query} ${city} address pincode road`,
        limit: 2,
      }),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as {
      data?: { web?: Array<{ title?: string; description?: string }> };
    };
    const text = (j.data?.web || [])
      .map((w) => `${w.title || ""} ${w.description || ""}`)
      .join(" ");
    const queryWords = query
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4 && w !== city.toLowerCase());
    if (queryWords.length === 0 || !queryWords.some((w) => text.toLowerCase().includes(w))) {
      return null;
    }
    const roadPinMatch = text.match(
      /([A-Za-z0-9\s]+(?:Road|Marg|Street|Avenue|Sector\s*\d+|Phase\s*\d+)[^,.]{0,40})/i
    );
    const pinMatch = text.match(/\b([1-8]\d{5})\b/);
    const refined = [roadPinMatch?.[1]?.trim(), pinMatch?.[1]].filter(Boolean).join(", ");
    return refined.length > 4 ? refined : null;
  } catch {
    return null;
  }
}

export async function geocodeIndianPlace(
  query: string,
  city: CityName
): Promise<{ point: GeoPoint; live: boolean; confidence: LocationConfidence }> {
  const anchor = CITY_ANCHORS[city];
  const state = CITY_STATES[city];
  const cleaned = query
    .replace(/\b(month|available|ready\s*to\s*move|immediate|family|bachelor|bachelors|nb|nobroker|99acres|magicbricks|housing)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  // 0. Prefer Google Maps Geocoding API when GOOGLE_MAPS_API_KEY is configured
  const googleKey = getGoogleMapsKey();
  if (googleKey) {
    const gQuery = cleaned.toLowerCase().includes(city.toLowerCase())
      ? `${cleaned}, India`
      : `${cleaned}, ${city}, India`;
    const gUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
      gQuery
    )}&components=country:IN&key=${encodeURIComponent(googleKey)}`;
    const gData = await fetchJsonWithTimeout<{
      status?: string;
      results?: Array<{
        formatted_address?: string;
        geometry?: { location?: { lat: number; lng: number } };
      }>;
    }>(gUrl, 3800);
    if (gData?.status === "OK" && gData.results && gData.results.length > 0) {
      for (const item of gData.results) {
        const lat = item.geometry?.location?.lat;
        const lng = item.geometry?.location?.lng;
        if (typeof lat !== "number" || typeof lng !== "number") continue;
        const dist = haversineKm({ lat, lng, label: "" }, { lat: anchor.lat, lng: anchor.lng, label: "" });
        if (dist <= 95) {
          return {
            point: {
              lat,
              lng,
              label: (item.formatted_address || cleaned).split(",").slice(0, 3).join(", "),
            },
            live: true,
            confidence: "STREET_LANDMARK_MATCH",
          };
        }
      }
    }
  }

  // Check if query matches a high-precision known Indian hub/suburb first when we have a satellite/suburb name
  const hubMatch = KNOWN_HUBS.find((hub) => hub.pattern.test(cleaned));

  const tryNominatim = async (searchText: string) => {
    const q = encodeURIComponent(searchText);
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=4&countrycodes=in&q=${q}`;
    const data = await fetchJsonWithTimeout<
      Array<{ lat: string; lon: string; display_name: string; importance?: number }>
    >(nomUrl, 3600);
    if (!data || data.length === 0) return null;

    const asksWest = /\bwest\b/i.test(cleaned);
    const asksEast = /\beast\b/i.test(cleaned);

    // Pick candidate within metro region (~95 km of city anchor) without East/West reversal
    for (const item of data) {
      const dn = item.display_name || "";
      if (asksWest && /\b(?:east|eas)\b/i.test(dn) && !/\bwest\b/i.test(dn)) continue;
      if (asksEast && /\bwest\b/i.test(dn) && !/\b(?:east|eas)\b/i.test(dn)) continue;
      const lat = Number.parseFloat(item.lat);
      const lng = Number.parseFloat(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const dist = haversineKm({ lat, lng, label: "" }, { lat: anchor.lat, lng: anchor.lng, label: "" });
      if (dist <= 95) {
        return {
          lat,
          lng,
          label: dn.split(",").slice(0, 2).join(", "),
        };
      }
    }
    return null;
  };

  const tryArcGisSingleLine = async (searchText: string, minScore = 82) => {
    const arcUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&SingleLine=${encodeURIComponent(
      searchText
    )}&location=${anchor.lng},${anchor.lat}&distance=85000&maxLocations=4&outFields=Match_addr,PlaceName,City,Region`;
    const arcData = await fetchJsonWithTimeout<{
      candidates?: Array<{
        address?: string;
        score?: number;
        location?: { x: number; y: number };
        attributes?: { Match_addr?: string; PlaceName?: string };
      }>;
    }>(arcUrl, 3600);
    if (!arcData?.candidates) return null;
    for (const c of arcData.candidates) {
      const lat = c.location?.y;
      const lng = c.location?.x;
      if (typeof lat !== "number" || typeof lng !== "number") continue;
      if ((c.score ?? 0) < minScore) continue;
      const dist = haversineKm({ lat, lng, label: "" }, { lat: anchor.lat, lng: anchor.lng, label: "" });
      if (dist <= 95) {
        const lbl = c.attributes?.PlaceName || c.address?.split(",").slice(0, 2).join(", ") || cleaned;
        return { lat, lng, label: lbl };
      }
    }
    return null;
  };

  // Strip city-zone cardinal descriptors (e.g. "Bangalore East", "West Hyderabad") so broad micro-markets
  // don't falsely trigger ArcGIS street/road matching onto an unrelated road name.
  const streetProbe = cleaned
    .replace(/\b(?:bangalore|bengaluru|hyderabad|pune|chennai|kolkata|delhi|gurgaon|gurugram|noida)\s+(?:east|west|north|south|central)\b/gi, "")
    .replace(/\b(?:east|west|north|south|central)\s+(?:bangalore|bengaluru|hyderabad|pune|chennai|kolkata|delhi|mumbai|gurgaon|gurugram|noida)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  // For specific streets, feet roads, landmarks, or directional West/East suburb queries, try ArcGIS street index first
  // (Nominatim maps "Bhayandar West" onto Bank of India New Golden Nest in Bhayandar East!)
  const hasStreetOrDirection = /\b(road|feet|ft|marg|street|lane|west|east|tower|hotel|mall|sector|phase)\b/i.test(
    streetProbe
  );
  if (hasStreetOrDirection) {
    const queryBase = streetProbe || cleaned;
    const withoutCity = queryBase.replace(new RegExp(`\\b${city}\\b`, "gi"), "").trim();
    const arcStreetHit =
      (await tryArcGisSingleLine(`${queryBase}, ${state}, India`, 86)) ||
      (withoutCity ? await tryArcGisSingleLine(`${withoutCity}, ${state}, India`, 86) : null);
    if (arcStreetHit) {
      return { point: arcStreetHit, live: true, confidence: "STREET_LANDMARK_MATCH" };
    }
  }

  const cleanNoZone = streetProbe || cleaned;
  const formatGeoLabel = (rawLabel: string): string => {
    const parts = rawLabel
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 1);
    const seen = new Set<string>();
    const out: string[] = [];
    for (const part of parts) {
      const norm = part.toLowerCase();
      if (seen.has(norm)) continue;
      seen.add(norm);
      out.push(part);
    }
    if (out.length === 1 && /^(?:block|tower|wing)\s*\d+$/i.test(out[0])) {
      const hintParts = cleanNoZone.split(",").map((s) => s.trim()).filter((s) => s.length > 2);
      for (const hp of hintParts.slice(0, 2)) {
        if (!seen.has(hp.toLowerCase())) {
          seen.add(hp.toLowerCase());
          out.push(hp);
        }
      }
    }
    return out.join(", ") || cleanNoZone || city;
  };

  const isBareCityHit = (labelStr: string): boolean => {
    const bare = labelStr.split(",")[0]?.trim().toLowerCase() || "";
    const queryIsOnlyCity = cleanNoZone.toLowerCase() === city.toLowerCase();
    if (queryIsOnlyCity) return false;
    return /^(?:bengaluru|bangalore|mumbai|delhi|new delhi|delhi ncr|hyderabad|pune)$/.test(bare);
  };

  // Avoid sending bare outer-district suburbs with ", Mumbai" only; try city first, then state/country fallback
  let nomHit = await tryNominatim(
    cleanNoZone.toLowerCase().includes(city.toLowerCase())
      ? `${cleanNoZone}, India`
      : `${cleanNoZone}, ${city}, India`
  );
  if (!nomHit) {
    const withoutCity = cleanNoZone.replace(new RegExp(`\\b${city}\\b`, "gi"), "").trim();
    if (withoutCity) {
      nomHit = await tryNominatim(`${withoutCity}, ${state}, India`);
    }
  }

  if (nomHit && !isBareCityHit(nomHit.label)) {
    return {
      point: { ...nomHit, label: formatGeoLabel(nomHit.label) },
      live: true,
      confidence: hasStreetOrDirection ? "STREET_LANDMARK_MATCH" : "SUBURB_CENTROID_APPROX",
    };
  }

  // If the query is essentially a broad known hub name without a specific street/building prefix, use hub before loose ArcGIS fuzzy matching
  if (hubMatch && !hasStreetOrDirection) {
    const remainder = cleanNoZone
      .replace(hubMatch.pattern, "")
      .replace(new RegExp(`\\b${city}\\b|india`, "gi"), "")
      .replace(/[^a-z0-9]/gi, "");
    if (remainder.length <= 6) {
      return {
        point: { lat: hubMatch.lat, lng: hubMatch.lng, label: hubMatch.label },
        live: true,
        confidence: "SUBURB_CENTROID_APPROX",
      };
    }
  }

  // Zero-billing web search refinement for obscure society/tower names missing a street road
  if (!hasStreetOrDirection && !hubMatch) {
    const refined = await tryFirecrawlAddressRefine(cleanNoZone, city);
    if (refined) {
      const arcRefined = await tryArcGisSingleLine(`${refined}, ${city}, India`, 78);
      if (arcRefined && !isBareCityHit(arcRefined.label)) {
        return {
          point: { ...arcRefined, label: formatGeoLabel(arcRefined.label) },
          live: true,
          confidence: "WEB_SEARCH_REFINED",
        };
      }
    }
  }

  const arcFallback = await tryArcGisSingleLine(`${cleanNoZone}, ${city}, India`, 70);
  if (arcFallback && !isBareCityHit(arcFallback.label)) {
    return {
      point: { ...arcFallback, label: formatGeoLabel(arcFallback.label) },
      live: true,
      confidence: hasStreetOrDirection ? "STREET_LANDMARK_MATCH" : "SUBURB_CENTROID_APPROX",
    };
  }

  if (hubMatch) {
    return {
      point: { lat: hubMatch.lat, lng: hubMatch.lng, label: hubMatch.label },
      live: false,
      confidence: "SUBURB_CENTROID_APPROX",
    };
  }

  return {
    point: {
      lat: anchor.lat,
      lng: anchor.lng,
      label: `${cleaned || city} (Location Unverified)`,
    },
    live: false,
    confidence: "UNVERIFIED_LOCATION",
  };
}

function detectChokepoint(city: CityName, originLabel: string, destLabel: string): string {
  const text = `${originLabel} ${destLabel}`.toLowerCase();
  if (city === "Bengaluru") {
    if (text.includes("panathur") || text.includes("varthur") || text.includes("balagere"))
      return "Panathur Railway Underpass & ORR Merge";
    if (text.includes("whitefield") || text.includes("hoodi"))
      return "Hoodi Circle & KR Puram Tin Factory";
    if (text.includes("bellandur") || text.includes("hsr") || text.includes("sarjapur"))
      return "ORR Bellandur / Iblur Junction";
    return "Outer Ring Road / Silk Board Corridor";
  }
  if (city === "Mumbai") {
    if (text.includes("powai") || text.includes("andheri"))
      return "JVLR & Saki Naka Junction";
    return "Western Express Highway / Sion Bottleneck";
  }
  if (city === "Delhi NCR") {
    return "NH-48 Sirhaul / DND Flyway Peak Queue";
  }
  if (city === "Hyderabad") {
    return "Mindspace Underpass / Gachibowli Junction";
  }
  return "Hinjewadi Phase 1 / Wakad Flyover";
}

async function fetchValhallaWalkMinutes(
  origin: GeoPoint,
  target: { lat: number; lng: number }
): Promise<{ walkMinutes: number; walkKm: number } | null> {
  try {
    const res = await fetch("https://valhalla1.openstreetmap.de/route", {
      method: "POST",
      signal: AbortSignal.timeout(3200),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locations: [
          { lat: origin.lat, lon: origin.lng },
          { lat: target.lat, lon: target.lng },
        ],
        costing: "pedestrian",
        units: "kilometers",
      }),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { trip?: { summary?: { time?: number; length?: number } } };
    const secs = j.trip?.summary?.time;
    const len = j.trip?.summary?.length;
    if (typeof secs === "number" && secs > 0) {
      return {
        walkMinutes: Math.max(2, Math.round(secs / 60)),
        walkKm: typeof len === "number" ? Math.round(len * 10) / 10 : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function computeCommuteReality(
  origin: GeoPoint,
  destination: GeoPoint | null,
  city: CityName,
  claimedMinutes: number | null,
  nearestMetroName: string | null,
  nearestMetroKm: number | null,
  nearestMetroPoint?: { lat: number; lng: number } | null
): Promise<CommuteReality> {
  const valhallaPromise =
    nearestMetroPoint ? fetchValhallaWalkMinutes(origin, nearestMetroPoint) : Promise.resolve(null);

  if (!destination) {
    const valhallaWalk = await valhallaPromise;
    const walkingToTransitMinutes =
      valhallaWalk?.walkMinutes ??
      (nearestMetroKm !== null ? Math.max(2, Math.round(((nearestMetroKm * 1.3) / 4.5) * 60)) : 0);

    return {
      hasWorkplace: false,
      claimedMinutes,
      claimedText: claimedMinutes ? `${claimedMinutes} min claimed` : "Not stated in listing",
      offPeakMinutes: 0,
      peakMinutes: 0,
      walkingToTransitMinutes,
      distanceKm: 0,
      slowdownMultiplier: null,
      routeSummary:
        nearestMetroName && nearestMetroKm !== null
          ? `${valhallaWalk?.walkKm || nearestMetroKm.toFixed(1)} km (${walkingToTransitMinutes} min real walk) to ${nearestMetroName} · Enter workplace to calculate daily commute`
          : "Enter your workplace / college above to measure peak-hour road & transit commute.",
      chokepointWarning: "Workplace not entered",
      routeCoordinates: [],
      sourceMode: "NOT_APPLICABLE",
    };
  }

  const googleKey = getGoogleMapsKey();
  let distanceKm = 0;
  let offPeakMinutes = 0;
  let peakMinutesOverride: number | null = null;
  let routeCoordinates: [number, number][] = [
    [origin.lat, origin.lng],
    [destination.lat, destination.lng],
  ];
  let sourceMode: CommuteReality["sourceMode"] = "HAVERSINE_ESTIMATE";

  if (googleKey) {
    const gDirUrl = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&departure_time=now&traffic_model=best_guess&key=${encodeURIComponent(
      googleKey
    )}`;
    const gDir = await fetchJsonWithTimeout<{
      status?: string;
      routes?: Array<{
        legs?: Array<{
          distance?: { value: number };
          duration?: { value: number };
          duration_in_traffic?: { value: number };
        }>;
      }>;
    }>(gDirUrl, 4000);
    const leg = gDir?.routes?.[0]?.legs?.[0];
    if (gDir?.status === "OK" && leg?.distance?.value && leg?.duration?.value) {
      distanceKm = Math.round((leg.distance.value / 1000) * 10) / 10;
      offPeakMinutes = Math.max(4, Math.round(leg.duration.value / 60));
      if (leg.duration_in_traffic?.value) {
        peakMinutesOverride = Math.max(offPeakMinutes + 2, Math.round(leg.duration_in_traffic.value / 60));
      }
      sourceMode = "LIVE_GOOGLE_MAPS";
    }
  }

  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
  const [osrm, valhallaWalk] = await Promise.all([
    fetchJsonWithTimeout<{
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { coordinates: Array<[number, number]> };
      }>;
    }>(osrmUrl, 4200),
    valhallaPromise,
  ]);

  if (osrm?.routes && osrm.routes.length > 0) {
    const r = osrm.routes[0];
    if (distanceKm === 0) distanceKm = Math.round((r.distance / 1000) * 10) / 10;
    if (offPeakMinutes === 0) offPeakMinutes = Math.max(4, Math.round(r.duration / 60));
    if (r.geometry?.coordinates && r.geometry.coordinates.length > 1) {
      routeCoordinates = r.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    }
    if (sourceMode === "HAVERSINE_ESTIMATE") sourceMode = "LIVE_OSRM";
  } else if (distanceKm === 0) {
    const straightKm = haversineKm(origin, destination);
    distanceKm = Math.max(1.2, Math.round(straightKm * 1.35 * 10) / 10);
    offPeakMinutes = Math.max(6, Math.round((distanceKm / 26) * 60));
  }

  const multiplier = PEAK_MULTIPLIERS[city];
  const peakMinutes =
    peakMinutesOverride ?? Math.max(offPeakMinutes + 4, Math.round(offPeakMinutes * multiplier));
  const walkingToTransitMinutes =
    valhallaWalk?.walkMinutes ??
    (nearestMetroKm !== null ? Math.max(2, Math.round(((nearestMetroKm * 1.3) / 4.5) * 60)) : Math.round(distanceKm * 3));

  const slowdownMultiplier =
    claimedMinutes && claimedMinutes > 0
      ? Math.round((peakMinutes / claimedMinutes) * 10) / 10
      : null;

  const chokepointWarning = detectChokepoint(city, origin.label, destination.label);

  const routeSummary =
    nearestMetroName && nearestMetroKm !== null && nearestMetroKm <= 2.5
      ? `${valhallaWalk?.walkKm || nearestMetroKm.toFixed(1)} km (${walkingToTransitMinutes} min walk) to ${nearestMetroName} · ${distanceKm} km total to workplace`
      : `${distanceKm} km road corridor · ${offPeakMinutes} min off-peak vs. ${peakMinutes} min at 9:15 AM`;

  return {
    hasWorkplace: true,
    claimedMinutes,
    claimedText: claimedMinutes ? `${claimedMinutes} min claimed` : "Not stated in listing",
    offPeakMinutes,
    peakMinutes,
    walkingToTransitMinutes,
    distanceKm,
    slowdownMultiplier,
    routeSummary,
    chokepointWarning,
    routeCoordinates,
    sourceMode,
  };
}

function classifyAqi(aqi: number | null): string {
  if (aqi === null) return "Unavailable";
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Sensitive";
  if (aqi <= 200) return "Unhealthy";
  return "Severe";
}

const TELEMETRY_CACHE = new Map<string, { ts: number; data: TelemetrySnapshot }>();
const TELEMETRY_TTL_MS = 5 * 60 * 1000;

export async function fetchHyperlocalTelemetry(point: GeoPoint): Promise<TelemetrySnapshot> {
  const cacheKey = `${point.lat.toFixed(3)},${point.lng.toFixed(3)}`;
  const cached = TELEMETRY_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < TELEMETRY_TTL_MS) {
    return cached.data;
  }

  // 1. Live AQI + Humidity/Precipitation + 5-point Elevation basin check via Open-Meteo (no key required)
  const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${point.lat.toFixed(4)}&longitude=${point.lng.toFixed(4)}&current=us_aqi,pm10,pm2_5`;
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${point.lat.toFixed(4)}&longitude=${point.lng.toFixed(4)}&current=relative_humidity_2m,precipitation`;
  const elevLats = [
    point.lat,
    point.lat + 0.01,
    point.lat - 0.01,
    point.lat,
    point.lat,
  ]
    .map((v) => v.toFixed(4))
    .join(",");
  const elevLngs = [
    point.lng,
    point.lng,
    point.lng,
    point.lng + 0.01,
    point.lng - 0.01,
  ]
    .map((v) => v.toFixed(4))
    .join(",");
  const elevUrl = `https://api.open-meteo.com/v1/elevation?latitude=${elevLats}&longitude=${elevLngs}`;

  // 2. Zero-Key Multi-Source Hyperlocal POI Pipeline: ArcGIS split-category + targeted brand queries + Nominatim + Photon OSM
  const vbTight = `${(point.lng - 0.028).toFixed(5)},${(point.lat + 0.028).toFixed(5)},${(point.lng + 0.028).toFixed(5)},${(point.lat - 0.028).toFixed(5)}`;
  const arcRevUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=json&location=${point.lng.toFixed(5)},${point.lat.toFixed(5)}`;
  const nomRevUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${point.lat.toFixed(5)}&lon=${point.lng.toFixed(5)}&zoom=15&addressdetails=1`;

  interface ArcPoiCandidate {
    address?: string;
    location?: { x: number; y: number };
    attributes?: {
      PlaceName?: string;
      ShortLabel?: string;
      Match_addr?: string;
      Type?: string;
      Distance?: number;
    };
  }

  interface NomPoiRow {
    osm_id?: number;
    place_id?: number;
    lat: string;
    lon: string;
    name?: string;
    display_name?: string;
    category?: string;
    class?: string;
    type?: string;
  }

  interface PhotonResponse {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: {
        osm_id?: number;
        name?: string;
        osm_key?: string;
        osm_value?: string;
      };
    }>;
  }

  const arcGroups: Array<{ cats: string; distance: number; max: number; hint: POICategory }> = [
    { cats: "Train Station", distance: 5500, max: 10, hint: "railway" },
    { cats: "Metro Station,Subway Station", distance: 6000, max: 10, hint: "metro" },
    { cats: "Bus Station,Bus Stop", distance: 2600, max: 12, hint: "bus" },
    { cats: "Primary School,Secondary School,High School,College", distance: 3200, max: 24, hint: "school" },
    { cats: "School", distance: 2800, max: 24, hint: "school" },
    { cats: "Shopping Center", distance: 4000, max: 24, hint: "shopping_center" },
    { cats: "Supermarket,Department Store", distance: 3800, max: 20, hint: "supermarket" },
    { cats: "Hospital,Medical Clinic", distance: 4200, max: 14, hint: "hospital" },
    { cats: "Pharmacy", distance: 2400, max: 10, hint: "pharmacy" },
    { cats: "Park,Garden", distance: 3500, max: 12, hint: "park" },
    { cats: "Police Station", distance: 2600, max: 8, hint: "police" },
  ];

  const arcBrandQueries: Array<{ text: string; distance: number; max: number; hint: POICategory }> = [
    { text: "DMart", distance: 5000, max: 5, hint: "supermarket" },
    { text: "Reliance Smart", distance: 4500, max: 4, hint: "supermarket" },
    { text: "Star Bazaar", distance: 4500, max: 4, hint: "supermarket" },
  ];

  const nomQueries: Array<{ q: string; cat: POICategory; viewbox: string; limit: number }> = [
    { q: "[highway=bus_stop]", cat: "bus", viewbox: vbTight, limit: 12 },
    { q: "[amenity=school]", cat: "school", viewbox: vbTight, limit: 15 },
    { q: "[amenity=marketplace]", cat: "market", viewbox: vbTight, limit: 8 },
  ];

  const photonQueries: Array<{ q: string; osmTag?: string; maxKm: number }> = [
    { q: "school", osmTag: "amenity:school", maxKm: 3.5 },
    { q: "school", osmTag: "building:school", maxKm: 3.5 },
    { q: "high school", maxKm: 3.2 },
    { q: "dmart", maxKm: 5.0 },
    { q: "mall", osmTag: "shop:mall", maxKm: 4.5 },
    { q: "market", osmTag: "amenity:marketplace", maxKm: 3.5 },
  ];

  const googleKey = getGoogleMapsKey();
  const googleRevPromise = googleKey
    ? fetchJsonWithTimeout<{
        status?: string;
        results?: Array<{
          address_components?: Array<{ long_name: string; types: string[] }>;
        }>;
      }>(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${point.lat.toFixed(5)},${point.lng.toFixed(5)}&key=${encodeURIComponent(
          googleKey
        )}`,
        3400
      )
    : Promise.resolve(null);

  const fetchArcNomPhotonFallback = async (): Promise<{
    arcRes: Array<{ candidates?: ArcPoiCandidate[] } | null>;
    arcBrandRes: Array<{ candidates?: ArcPoiCandidate[] } | null>;
    nomRes: Array<NomPoiRow[] | null>;
    photonRes: Array<PhotonResponse | null>;
  }> => {
    const fetchArcGroup = (g: { cats: string; distance: number; max: number }) => {
      const u = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&category=${encodeURIComponent(
        g.cats
      )}&location=${point.lng.toFixed(5)},${point.lat.toFixed(5)}&distance=${g.distance}&maxLocations=${g.max}&outFields=PlaceName,ShortLabel,Match_addr,Type,Distance`;
      return fetchJsonWithTimeout<{ candidates?: ArcPoiCandidate[] }>(u, 4500);
    };

    // Wave 1 (ArcGIS primary + Photon OSM in parallel) -> Wave 2 (remaining ArcGIS + brand queries) prevents ArcGIS burst drops
    const [arcWave1, photonRes] = await Promise.all([
      Promise.all(arcGroups.slice(0, 6).map(fetchArcGroup)),
      Promise.all(
        photonQueries.map((pq) => {
          const tagPart = pq.osmTag ? `&osm_tag=${encodeURIComponent(pq.osmTag)}` : "";
          const u = `https://photon.komoot.io/api/?q=${encodeURIComponent(pq.q)}${tagPart}&lat=${point.lat.toFixed(5)}&lon=${point.lng.toFixed(5)}&limit=15`;
          return fetchJsonWithTimeout<PhotonResponse>(u, 3800);
        })
      ),
    ]);

    const [arcWave2, arcBrandRes] = await Promise.all([
      Promise.all(arcGroups.slice(6).map(fetchArcGroup)),
      Promise.all(
        arcBrandQueries.map((b) => {
          const u = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&SingleLine=${encodeURIComponent(
            b.text
          )}&location=${point.lng.toFixed(5)},${point.lat.toFixed(5)}&distance=${b.distance}&maxLocations=${b.max}&outFields=PlaceName,ShortLabel,Match_addr,Type,Distance`;
          return fetchJsonWithTimeout<{ candidates?: ArcPoiCandidate[] }>(u, 3800);
        })
      ),
    ]);
    const arcRes = [...arcWave1, ...arcWave2];

    // Hit Nominatim sequentially with polite pacing for bus stops + schools (or marketplace if needed)
    const nomRes: Array<NomPoiRow[] | null> = [];
    for (const nq of nomQueries.slice(0, 2)) {
      const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(nq.q)}&bounded=1&viewbox=${nq.viewbox}&limit=${nq.limit}`;
      nomRes.push(await fetchJsonWithTimeout<NomPoiRow[]>(u, 3200));
    }
    // Keep 3rd slot null unless bus/school returned empty
    if ((nomRes[0]?.length ?? 0) === 0 || (nomRes[1]?.length ?? 0) === 0) {
      const nq = nomQueries[2];
      const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(nq.q)}&bounded=1&viewbox=${nq.viewbox}&limit=${nq.limit}`;
      nomRes.push(await fetchJsonWithTimeout<NomPoiRow[]>(u, 3000));
    } else {
      nomRes.push(null);
    }

    return { arcRes, arcBrandRes, nomRes, photonRes };
  };

  const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gsradius=3500&gscoord=${point.lat.toFixed(
    5
  )}|${point.lng.toFixed(5)}&gslimit=12&format=json`;

  const [aqiData, weatherData, elevData, arcRevData, revData, wikiData, googleRevData, googlePois] =
    await Promise.all([
      fetchJsonWithTimeout<{
        current?: { us_aqi?: number; pm10?: number; pm2_5?: number };
      }>(aqiUrl, 3400),
      fetchJsonWithTimeout<{
        current?: { relative_humidity_2m?: number; precipitation?: number };
      }>(weatherUrl, 3200),
      fetchJsonWithTimeout<{ elevation?: number[] }>(elevUrl, 3400),
      fetchJsonWithTimeout<{
        address?: { Neighborhood?: string; District?: string; Subregion?: string; City?: string; Postal?: string; ShortLabel?: string };
      }>(arcRevUrl, 3500),
      fetchJsonWithTimeout<{
        display_name?: string;
        address?: Record<string, string>;
      }>(nomRevUrl, 3200),
      fetchJsonWithTimeout<{
        query?: { geosearch?: Array<{ pageid: number; title: string; lat: number; lon: number; dist: number }> };
      }>(wikiUrl, 3200),
      googleRevPromise,
      googleKey ? fetchGoogleNearbyPlaces(point, googleKey) : Promise.resolve([] as NearbyPOI[]),
    ]);

  const fallbackBundles =
    googlePois.length > 0
      ? {
          arcRes: [] as Array<{ candidates?: ArcPoiCandidate[] } | null>,
          arcBrandRes: [] as Array<{ candidates?: ArcPoiCandidate[] } | null>,
          nomRes: [] as Array<NomPoiRow[] | null>,
          photonRes: [] as Array<PhotonResponse | null>,
        }
      : await fetchArcNomPhotonFallback();

  const aqi =
    typeof aqiData?.current?.us_aqi === "number" ? Math.round(aqiData.current.us_aqi) : null;
  const pm25 =
    typeof aqiData?.current?.pm2_5 === "number" ? Math.round(aqiData.current.pm2_5 * 10) / 10 : null;
  const pm10 =
    typeof aqiData?.current?.pm10 === "number" ? Math.round(aqiData.current.pm10 * 10) / 10 : null;
  const relativeHumidityPct =
    typeof weatherData?.current?.relative_humidity_2m === "number"
      ? Math.round(weatherData.current.relative_humidity_2m)
      : null;

  const wikiGeo = wikiData?.query?.geosearch || [];
  const nearWaterBody = wikiGeo.find(
    (w) =>
      w.dist <= 1800 &&
      /\b(?:river|creek|lake|canal|nallah|nala|lagoon|pond|tank)\b/i.test(w.title)
  );

  let elevationMeters: number | null = null;
  let surroundingMinElevation: number | null = null;
  let elevationDeltaMeters: number | null = null;
  let floodRisk: TelemetrySnapshot["floodRisk"] = "Moderate";
  let floodReason = "Insufficient terrain grid data; verify basement drainage manually.";

  if (elevData?.elevation && elevData.elevation.length >= 5) {
    elevationMeters = Math.round(elevData.elevation[0]);
    const neighbors = elevData.elevation.slice(1);
    const avgNeighbor = neighbors.reduce((s, n) => s + n, 0) / neighbors.length;
    surroundingMinElevation = Math.round(Math.min(...neighbors));
    elevationDeltaMeters = Math.round((elevData.elevation[0] - avgNeighbor) * 10) / 10;

    if (elevationDeltaMeters <= -4.5 || (elevationMeters <= 10 && (nearWaterBody || elevationDeltaMeters <= -2.0))) {
      floodRisk = "High";
      floodReason =
        elevationDeltaMeters <= -4.5
          ? `Sits ${Math.abs(elevationDeltaMeters)}m below surrounding 1km terrain (drainage basin).`
          : nearWaterBody
          ? `Low elevation (${elevationMeters}m ASL) within ${(nearWaterBody.dist / 1000).toFixed(1)} km of ${nearWaterBody.title} — monsoon waterlogging risk.`
          : `Low coastal elevation (${elevationMeters}m ASL) in local dip (${elevationDeltaMeters}m).`;
    } else if (elevationMeters < 15 || elevationDeltaMeters <= -1.5 || nearWaterBody) {
      floodRisk = "Moderate";
      floodReason = nearWaterBody
        ? `${elevationMeters}m ASL near ${nearWaterBody.title} (${(nearWaterBody.dist / 1000).toFixed(1)} km) — check street drainage.`
        : elevationMeters < 15
        ? `Coastal elevation (${elevationMeters}m ASL); verify society plinth height & storm drains.`
        : `Slightly below immediate neighbors (${elevationDeltaMeters}m); inspect basement drainage.`;
    } else {
      floodRisk = "Low";
      floodReason = `Elevated terrain (${elevationMeters}m ASL, +${elevationDeltaMeters}m vs. local avg).`;
    }
  }

  let dampnessRisk: TelemetrySnapshot["dampnessRisk"] = "Low";
  let dampnessReason = "Moderate ambient humidity and terrain drainage; perform standard wall/plumbing check.";
  if (
    (relativeHumidityPct !== null && relativeHumidityPct >= 78 && (floodRisk === "High" || (elevationMeters !== null && elevationMeters <= 14))) ||
    (floodRisk === "High" && nearWaterBody)
  ) {
    dampnessRisk = "High";
    dampnessReason = `${relativeHumidityPct !== null ? `${relativeHumidityPct}% humidity` : "Coastal moisture"} + low-lying terrain (${elevationMeters ?? "low"}m ASL) elevates monsoon wall seepage & mold risk—inspect behind wardrobes & bathroom ceilings.`;
  } else if (
    (relativeHumidityPct !== null && relativeHumidityPct >= 68) ||
    floodRisk === "Moderate" ||
    nearWaterBody
  ) {
    dampnessRisk = "Moderate";
    dampnessReason = `${relativeHumidityPct !== null ? `${relativeHumidityPct}% live humidity` : "Seasonal moisture"} — check exterior-facing walls, window sills, and AC drain lines for dampness.`;
  }

  const pois: NearbyPOI[] = [...googlePois];
  const hasGooglePois = googlePois.length > 0;
  let hasLivePoiData = hasGooglePois;

  const pushArcCandidates = (
    candidates: ArcPoiCandidate[] | undefined,
    hintCategory: POICategory,
    maxDistMeters: number,
    idPrefix: string
  ) => {
    if (!candidates || candidates.length === 0) return;
    hasLivePoiData = true;
    for (const c of candidates) {
      const lat = c.location?.y;
      const lng = c.location?.x;
      if (typeof lat !== "number" || typeof lng !== "number") continue;
      const rawName = (
        c.attributes?.PlaceName ||
        c.attributes?.ShortLabel ||
        c.attributes?.Match_addr?.split(",")[0] ||
        c.address ||
        ""
      ).trim();
      if (!rawName || rawName.length < 2) continue;
      const distanceMeters = Math.round(haversineKm(point, { lat, lng, label: "" }) * 1000);
      if (distanceMeters > maxDistMeters) continue;

      const classified = classifyIndianPoi({
        name: rawName,
        rawCategoryHint: c.attributes?.Type || "",
        sourceCategory: hintCategory,
        lat,
        lng,
        distanceMeters,
        idPrefix,
      });
      if (classified) pois.push(classified);
    }
  };

  fallbackBundles.arcRes.forEach((grp, idx) => {
    const spec = arcGroups[idx];
    if (!spec) return;
    pushArcCandidates(grp?.candidates, spec.hint, spec.distance + 400, "arc");
  });

  fallbackBundles.arcBrandRes.forEach((grp, idx) => {
    const spec = arcBrandQueries[idx];
    if (!spec) return;
    pushArcCandidates(grp?.candidates, spec.hint, spec.distance + 500, "arcb");
  });

  // Merge OSM Nominatim hits
  fallbackBundles.nomRes.forEach((rows, idx) => {
    const spec = nomQueries[idx];
    if (!spec || !Array.isArray(rows) || rows.length === 0) return;
    hasLivePoiData = true;
    for (const row of rows) {
      const lat = Number.parseFloat(row.lat);
      const lng = Number.parseFloat(row.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const rawName = (row.name || row.display_name?.split(",")[0] || "").trim();
      if (!rawName || rawName.length < 2) continue;
      const distanceMeters = Math.round(haversineKm(point, { lat, lng, label: "" }) * 1000);
      if (distanceMeters > 5000) continue;

      const classified = classifyIndianPoi({
        name: rawName,
        sourceCategory: spec.cat,
        osmKey: row.class || row.category || "",
        osmValue: row.type || "",
        lat,
        lng,
        distanceMeters,
        idPrefix: "nom",
      });
      if (classified) pois.push(classified);
    }
  });

  // Merge Photon OSM hits (strictly distance-filtered!)
  fallbackBundles.photonRes.forEach((resp, idx) => {
    const spec = photonQueries[idx];
    if (!spec || !resp?.features) return;
    for (const feat of resp.features) {
      const coords = feat.geometry?.coordinates;
      const props = feat.properties;
      if (!coords || coords.length < 2 || !props?.name) continue;
      const [lng, lat] = coords;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const distKm = haversineKm(point, { lat, lng, label: "" });
      if (distKm > spec.maxKm) continue;
      hasLivePoiData = true;

      const classified = classifyIndianPoi({
        name: props.name,
        osmKey: props.osm_key || "",
        osmValue: props.osm_value || "",
        lat,
        lng,
        distanceMeters: Math.round(distKm * 1000),
        idPrefix: "ph",
      });
      if (classified) pois.push(classified);
    }
  });

  // Merge Wikimedia Geosearch landmark POIs
  for (const w of wikiGeo) {
    if (w.dist > 4500) continue;
    let wCat: POICategory | null = null;
    if (/\bmetro\s*station\b/i.test(w.title)) wCat = "metro";
    else if (/\brailway\s*station\b/i.test(w.title)) wCat = "railway";
    else if (/\bhospital\b/i.test(w.title)) wCat = "hospital";
    else if (/\bmall\b/i.test(w.title)) wCat = "mall";
    else if (/\bschool\b/i.test(w.title)) wCat = "school";
    if (!wCat) continue;
    const classified = classifyIndianPoi({
      name: w.title,
      sourceCategory: wCat,
      lat: w.lat,
      lng: w.lon,
      distanceMeters: Math.round(w.dist),
      idPrefix: "wiki",
    });
    if (classified) pois.push(classified);
  }

  // Augment from regional POI anchors within 3.8km only when a key category returned fewer than 2 hits
  for (const fb of REGIONAL_POIS) {
    const distMeters = Math.round(haversineKm(point, { lat: fb.lat, lng: fb.lng, label: "" }) * 1000);
    if (
      distMeters <= 3800 &&
      !pois.some(
        (p) =>
          p.category === fb.category &&
          p.name.toLowerCase().includes(fb.name.split(" ")[0].toLowerCase())
      )
    ) {
      const catCount = pois.filter((p) => p.category === fb.category).length;
      if (catCount < 2) {
        pois.push({
          ...fb,
          source: "regional_anchor",
          distanceMeters: distMeters,
          walkMinutes: Math.max(1, Math.round(((distMeters / 1000) / 4.5) * 60)),
          autoMinutes: Math.max(2, Math.round(((distMeters / 1000) / 18) * 60) + 1),
          googleMapsUrl: buildGoogleMapsPlaceUrl(fb.name, fb.lat, fb.lng),
        });
      }
    }
  }

  const dedupedPois = deduplicatePois(pois);

  // Extract clean nearby areas/micro-localities (filter out raw pincodes, spelling duplicates & broad state/district clutter)
  const nearbyAreasSet = new Set<string>();
  const seenAreaNorms = new Set<string>();
  const addCleanArea = (val?: string | null) => {
    if (!val || typeof val !== "string") return;
    const normalizedText = val.replace(/\bBhayander\b/gi, "Bhayandar").replace(/\s+/g, " ").trim();
    if (normalizedText.length <= 2) return;
    if (/^\d{5,6}$/.test(normalizedText)) return;
    if (/^(?:india|maharashtra|karnataka|telangana|haryana|delhi|tamil nadu|thane|bangalore urban|bengaluru urban)$/i.test(normalizedText)) {
      return;
    }
    const normKey = normalizedText.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!normKey || seenAreaNorms.has(normKey)) return;
    seenAreaNorms.add(normKey);
    nearbyAreasSet.add(normalizedText);
  };

  if (googleRevData?.results?.[0]?.address_components) {
    for (const comp of googleRevData.results[0].address_components) {
      if (
        comp.types.some((t) =>
          ["sublocality_level_2", "sublocality_level_1", "sublocality", "neighborhood", "locality"].includes(t)
        )
      ) {
        addCleanArea(comp.long_name);
      }
    }
  }
  if (revData?.address) {
    for (const k of ["neighbourhood", "suburb", "quarter", "residential", "road", "city_district", "town"]) {
      addCleanArea(revData.address[k]);
    }
  }
  if (arcRevData?.address) {
    for (const val of [arcRevData.address.Neighborhood, arcRevData.address.District]) {
      addCleanArea(val);
    }
  }
  for (const hub of KNOWN_HUBS) {
    const dist = haversineKm(point, { lat: hub.lat, lng: hub.lng, label: hub.label });
    if (dist <= 4.5) {
      addCleanArea(hub.label.split(",")[0].trim());
    }
  }

  const railways = dedupedPois.filter((p) => p.category === "railway");
  const metros = dedupedPois.filter((p) => p.category === "metro");
  const buses = dedupedPois.filter((p) => p.category === "bus");
  const schools = dedupedPois.filter((p) => p.category === "school");
  const coaching = dedupedPois.filter((p) => p.category === "coaching");
  const colleges = dedupedPois.filter((p) => p.category === "college");
  const malls = dedupedPois.filter((p) => p.category === "mall");
  const supermarkets = dedupedPois.filter((p) => p.category === "supermarket");
  const shoppingCenters = dedupedPois.filter((p) => p.category === "shopping_center");
  const markets = dedupedPois.filter((p) => p.category === "market");
  const hospitals = dedupedPois.filter((p) => p.category === "hospital");
  const pharmacies = dedupedPois.filter((p) => p.category === "pharmacy");
  const police = dedupedPois.filter((p) => p.category === "police");
  const parks = dedupedPois.filter((p) => p.category === "park");

  const railAndMetro = [...railways, ...metros].sort((a, b) => a.distanceMeters - b.distanceMeters);
  const nearestMetro = railAndMetro[0] ?? buses[0] ?? null;

  // Keep rich coverage across ALL categories (up to 14 per category instead of truncating at 4!)
  const featuredPois: NearbyPOI[] = [];
  for (const group of [
    railways.slice(0, 10),
    metros.slice(0, 10),
    buses.slice(0, 12),
    schools.slice(0, 22),
    coaching.slice(0, 12),
    colleges.slice(0, 10),
    malls.slice(0, 10),
    supermarkets.slice(0, 14),
    shoppingCenters.slice(0, 12),
    markets.slice(0, 10),
    hospitals.slice(0, 12),
    pharmacies.slice(0, 10),
    police.slice(0, 8),
    parks.slice(0, 12),
  ]) {
    featuredPois.push(...group);
  }
  featuredPois.sort((a, b) => a.distanceMeters - b.distanceMeters);

  const snapshot: TelemetrySnapshot = {
    aqi,
    aqiCategory: classifyAqi(aqi),
    pm25,
    pm10,
    elevationMeters,
    surroundingMinElevation,
    elevationDeltaMeters,
    floodRisk,
    floodReason,
    relativeHumidityPct,
    dampnessRisk,
    dampnessReason,
    nearbyMetroCount: railAndMetro.length,
    nearbyRailwayCount: railways.length,
    nearbyBusCount: buses.length,
    nearestMetroName: nearestMetro?.name ?? null,
    nearestMetroKm: nearestMetro ? Math.round((nearestMetro.distanceMeters / 1000) * 10) / 10 : null,
    nearbyHospitalCount: hospitals.length,
    nearbySchoolCount: schools.length,
    nearbyCoachingCount: coaching.length,
    nearbyCollegeCount: colleges.length,
    nearbySupermarketCount: supermarkets.length,
    nearbyMallCount: malls.length,
    nearbyShoppingCenterCount: shoppingCenters.length,
    nearbyMarketCount: markets.length,
    nearbyPharmacyCount: pharmacies.length,
    nearbyParkCount: parks.length,
    nearbyPoliceCount: police.length,
    nearbyAreas: Array.from(nearbyAreasSet).slice(0, 10),
    pois: featuredPois.slice(0, 140),
    sourceMode: hasGooglePois
      ? "LIVE_GOOGLE_MAPS"
      : aqiData || elevData || hasLivePoiData || revData
      ? "LIVE_OPEN_METEO_OSM"
      : "FALLBACK_ESTIMATE",
  };

  if (snapshot.sourceMode !== "FALLBACK_ESTIMATE") {
    TELEMETRY_CACHE.set(cacheKey, { ts: Date.now(), data: snapshot });
    if (TELEMETRY_CACHE.size > 200) {
      const oldestKey = TELEMETRY_CACHE.keys().next().value;
      if (oldestKey) TELEMETRY_CACHE.delete(oldestKey);
    }
  }

  return snapshot;
}
