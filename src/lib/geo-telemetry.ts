import type { CityName, CommuteReality, GeoPoint, NearbyPOI, TelemetrySnapshot } from "./types";

const CITY_ANCHORS: Record<CityName, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  "Delhi NCR": { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Pune: { lat: 18.5204, lng: 73.8567 },
};

// Known locality & tech-park fallback coordinates when Nominatim rate-limits or query is noisy
const KNOWN_HUBS: Array<{ pattern: RegExp; lat: number; lng: number; label: string }> = [
  { pattern: /prestige shantiniketan|hoodi/i, lat: 12.9901, lng: 77.7279, label: "Prestige Shantiniketan, Whitefield" },
  { pattern: /brigade metropolis|mahadevapura|garudacharpalya/i, lat: 12.9912, lng: 77.6987, label: "Brigade Metropolis, Mahadevapura" },
  { pattern: /sobha dream acres|panathur|varthur|balagere/i, lat: 12.9389, lng: 77.7052, label: "Panathur / Varthur, Bengaluru" },
  { pattern: /prestige lakeside habitat/i, lat: 12.9435, lng: 77.7438, label: "Prestige Lakeside Habitat, Varthur" },
  { pattern: /godrej air/i, lat: 12.9918, lng: 77.7161, label: "Godrej Air, Hoodi" },
  { pattern: /whitefield|itpl/i, lat: 12.9698, lng: 77.75, label: "Whitefield, Bengaluru" },
  { pattern: /bagmane tech park|cv raman nagar/i, lat: 12.9795, lng: 77.6606, label: "Bagmane Tech Park, CV Raman Nagar" },
  { pattern: /embassy golflinks|domlur/i, lat: 12.9507, lng: 77.6435, label: "Embassy GolfLinks, Domlur" },
  { pattern: /indiranagar|100 feet road/i, lat: 12.9784, lng: 77.6408, label: "Indiranagar, Bengaluru" },
  { pattern: /koramangala/i, lat: 12.9352, lng: 77.6245, label: "Koramangala, Bengaluru" },
  { pattern: /bellandur|ecospace|ecoworld/i, lat: 12.9279, lng: 77.6762, label: "Bellandur / ORR, Bengaluru" },
  { pattern: /hsr layout|hsr/i, lat: 12.9121, lng: 77.6446, label: "HSR Layout, Bengaluru" },
  { pattern: /marathahalli/i, lat: 12.9592, lng: 77.6974, label: "Marathahalli, Bengaluru" },
  { pattern: /manyata|hebbal/i, lat: 13.0458, lng: 77.6203, label: "Manyata / Hebbal, Bengaluru" },
  { pattern: /electronic city/i, lat: 12.8452, lng: 77.6602, label: "Electronic City, Bengaluru" },
  { pattern: /powai|hiranandani/i, lat: 19.1176, lng: 72.906, label: "Powai, Mumbai" },
  { pattern: /lodha amara|kolshet/i, lat: 19.2317, lng: 72.9896, label: "Lodha Amara, Thane" },
  { pattern: /bandra|bkc/i, lat: 19.0607, lng: 72.8634, label: "Bandra / BKC, Mumbai" },
  { pattern: /andheri/i, lat: 19.1136, lng: 72.8697, label: "Andheri, Mumbai" },
  { pattern: /lower parel|worli/i, lat: 18.9977, lng: 72.8376, label: "Lower Parel, Mumbai" },
  { pattern: /dlf capital greens|moti nagar/i, lat: 28.6591, lng: 77.1489, label: "DLF Capital Greens, Moti Nagar" },
  { pattern: /connaught place/i, lat: 28.6315, lng: 77.2167, label: "Connaught Place, New Delhi" },
  { pattern: /cyber hub|cyber city|dlf phase/i, lat: 28.495, lng: 77.0895, label: "DLF Cyber City, Gurugram" },
  { pattern: /sohna road|sector 49|gurugram/i, lat: 28.4189, lng: 77.0438, label: "Gurugram" },
  { pattern: /noida|indirapuram/i, lat: 28.6279, lng: 77.3649, label: "Noida / Indirapuram" },
  { pattern: /my home bhooja|raidurg/i, lat: 17.4342, lng: 78.3749, label: "My Home Bhooja, Raidurg" },
  { pattern: /prestige high fields|nanakramguda|financial district|gachibowli/i, lat: 17.4203, lng: 78.3422, label: "Financial District / Gachibowli, Hyderabad" },
  { pattern: /aparna sarovar|nallagandla/i, lat: 17.4666, lng: 78.3081, label: "Nallagandla, Hyderabad" },
  { pattern: /rainbow vistas|kukatpally/i, lat: 17.4799, lng: 78.3991, label: "Kukatpally, Hyderabad" },
  { pattern: /hitec|madhapur|mindspace|kondapur/i, lat: 17.4435, lng: 78.3772, label: "HITEC City, Hyderabad" },
  { pattern: /blue ridge|hinjewadi/i, lat: 18.5793, lng: 73.7389, label: "Hinjewadi, Pune" },
  { pattern: /amanora|magarpatta|hadapsar/i, lat: 18.5196, lng: 73.9383, label: "Hadapsar / Magarpatta, Pune" },
  { pattern: /kharadi|gera world|eon it park/i, lat: 18.5538, lng: 73.9477, label: "Kharadi, Pune" },
  { pattern: /wakad|baner/i, lat: 18.5987, lng: 73.7688, label: "Wakad / Baner, Pune" },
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

export async function geocodeIndianPlace(
  query: string,
  city: CityName
): Promise<{ point: GeoPoint; live: boolean }> {
  const trimmed = query.trim();
  const q = encodeURIComponent(`${trimmed}, ${city}, India`);
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${q}`;
  const data = await fetchJsonWithTimeout<
    Array<{ lat: string; lon: string; display_name: string }>
  >(nomUrl, 4000);

  if (data && data.length > 0) {
    const lat = Number.parseFloat(data[0].lat);
    const lng = Number.parseFloat(data[0].lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return {
        point: {
          lat,
          lng,
          label: data[0].display_name.split(",").slice(0, 2).join(", "),
        },
        live: true,
      };
    }
  }

  for (const hub of KNOWN_HUBS) {
    if (hub.pattern.test(trimmed)) {
      return {
        point: { lat: hub.lat, lng: hub.lng, label: hub.label },
        live: false,
      };
    }
  }

  const anchor = CITY_ANCHORS[city];
  return {
    point: {
      lat: anchor.lat + ((trimmed.length % 7) - 3) * 0.012,
      lng: anchor.lng + ((trimmed.length % 5) - 2) * 0.014,
      label: `${trimmed || city} (${city} Center Approx)`,
    },
    live: false,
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

export async function computeCommuteReality(
  origin: GeoPoint,
  destination: GeoPoint,
  city: CityName,
  claimedMinutes: number | null,
  nearestMetroName: string | null,
  nearestMetroKm: number | null
): Promise<CommuteReality> {
  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
  const osrm = await fetchJsonWithTimeout<{
    routes?: Array<{
      distance: number;
      duration: number;
      geometry?: { coordinates: Array<[number, number]> };
    }>;
  }>(osrmUrl, 4200);

  let distanceKm = 0;
  let offPeakMinutes = 0;
  let routeCoordinates: [number, number][] = [
    [origin.lat, origin.lng],
    [destination.lat, destination.lng],
  ];
  let sourceMode: CommuteReality["sourceMode"] = "HAVERSINE_ESTIMATE";

  if (osrm?.routes && osrm.routes.length > 0) {
    const r = osrm.routes[0];
    distanceKm = Math.round((r.distance / 1000) * 10) / 10;
    offPeakMinutes = Math.max(4, Math.round(r.duration / 60));
    if (r.geometry?.coordinates && r.geometry.coordinates.length > 1) {
      routeCoordinates = r.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    }
    sourceMode = "LIVE_OSRM";
  } else {
    const straightKm = haversineKm(origin, destination);
    distanceKm = Math.max(1.2, Math.round(straightKm * 1.35 * 10) / 10);
    offPeakMinutes = Math.max(6, Math.round((distanceKm / 26) * 60));
  }

  const multiplier = PEAK_MULTIPLIERS[city];
  const peakMinutes = Math.max(offPeakMinutes + 4, Math.round(offPeakMinutes * multiplier));
  const walkingToTransitMinutes =
    nearestMetroKm !== null ? Math.max(2, Math.round((nearestMetroKm / 4.5) * 60)) : Math.round(distanceKm * 3);

  const slowdownMultiplier =
    claimedMinutes && claimedMinutes > 0
      ? Math.round((peakMinutes / claimedMinutes) * 10) / 10
      : null;

  const chokepointWarning = detectChokepoint(city, origin.label, destination.label);

  const routeSummary =
    nearestMetroName && nearestMetroKm !== null && nearestMetroKm <= 2.5
      ? `${nearestMetroKm.toFixed(1)} km (${walkingToTransitMinutes} min walk/e-auto) to ${nearestMetroName} · ${distanceKm} km total to workplace`
      : `${distanceKm} km road corridor · ${offPeakMinutes} min off-peak vs. ${peakMinutes} min at 9:15 AM`;

  return {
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

export async function fetchHyperlocalTelemetry(point: GeoPoint): Promise<TelemetrySnapshot> {
  // 1. Live AQI + 5-point Elevation basin check via Open-Meteo (no key required)
  const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${point.lat.toFixed(4)}&longitude=${point.lng.toFixed(4)}&current=us_aqi,pm10,pm2_5`;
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

  // 2. Live nearby Metro/Transit/Hospitals/Schools via OSM Overpass API (nodes + ways via out center)
  const overpassQuery = `[out:json][timeout:3];(nwr["station"="subway"](around:2600,${point.lat},${point.lng});nwr["railway"="station"](around:2600,${point.lat},${point.lng});nwr["amenity"="hospital"](around:2800,${point.lat},${point.lng});nwr["amenity"="school"](around:2000,${point.lat},${point.lng}););out center 25;`;
  const overpassUrl = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`;

  const [aqiData, elevData, osmData] = await Promise.all([
    fetchJsonWithTimeout<{
      current?: { us_aqi?: number; pm10?: number; pm2_5?: number };
    }>(aqiUrl, 3400),
    fetchJsonWithTimeout<{ elevation?: number[] }>(elevUrl, 3400),
    fetchJsonWithTimeout<{
      elements?: Array<{
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: { name?: string; station?: string; railway?: string; amenity?: string };
      }>;
    }>(overpassUrl, 3400),
  ]);

  const aqi =
    typeof aqiData?.current?.us_aqi === "number" ? Math.round(aqiData.current.us_aqi) : null;
  const pm25 =
    typeof aqiData?.current?.pm2_5 === "number" ? Math.round(aqiData.current.pm2_5 * 10) / 10 : null;
  const pm10 =
    typeof aqiData?.current?.pm10 === "number" ? Math.round(aqiData.current.pm10 * 10) / 10 : null;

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

    if (elevationMeters < 15 || elevationDeltaMeters <= -4.5) {
      floodRisk = "High";
      floodReason =
        elevationMeters < 15
          ? `Low coastal/riverine elevation (${elevationMeters}m ASL) — high monsoon pooling risk.`
          : `Sits ${Math.abs(elevationDeltaMeters)}m below surrounding 1km terrain (drainage basin).`;
    } else if (elevationDeltaMeters <= -1.5) {
      floodRisk = "Moderate";
      floodReason = `Slightly below immediate neighbors (${elevationDeltaMeters}m); inspect basement/approach road.`;
    } else {
      floodRisk = "Low";
      floodReason = `Elevated terrain (${elevationMeters}m ASL, +${elevationDeltaMeters}m vs. local avg).`;
    }
  }

  const pois: NearbyPOI[] = [];
  if (osmData?.elements) {
    for (const el of osmData.elements) {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      if (!lat || !lon) continue;
      const distKm = haversineKm(point, { lat, lng: lon, label: "" });
      const distanceMeters = Math.round(distKm * 1000);
      let category: NearbyPOI["category"] | null = null;
      if (el.tags?.station === "subway" || el.tags?.railway === "station") {
        category = "metro";
      } else if (el.tags?.amenity === "hospital") {
        category = "hospital";
      } else if (el.tags?.amenity === "school") {
        category = "school";
      }
      if (!category) continue;
      pois.push({
        id: `${category}-${el.id}`,
        name: el.tags?.name || (category === "metro" ? "Transit Station" : category === "hospital" ? "Hospital" : "School"),
        category,
        distanceMeters,
        lat,
        lng: lon,
      });
    }
  }

  // Fallback regional POI lookup when Overpass times out or drops nodes
  if (pois.length === 0) {
    for (const fb of REGIONAL_POIS) {
      const distMeters = Math.round(haversineKm(point, { lat: fb.lat, lng: fb.lng, label: "" }) * 1000);
      if (distMeters <= 3200) {
        pois.push({ ...fb, distanceMeters: distMeters });
      }
    }
  }

  pois.sort((a, b) => a.distanceMeters - b.distanceMeters);
  const metros = pois.filter((p) => p.category === "metro");
  const hospitals = pois.filter((p) => p.category === "hospital");
  const schools = pois.filter((p) => p.category === "school");

  const nearestMetro = metros[0] ?? null;

  return {
    aqi,
    aqiCategory: classifyAqi(aqi),
    pm25,
    pm10,
    elevationMeters,
    surroundingMinElevation,
    elevationDeltaMeters,
    floodRisk,
    floodReason,
    nearbyMetroCount: metros.length,
    nearestMetroName: nearestMetro?.name ?? null,
    nearestMetroKm: nearestMetro ? Math.round((nearestMetro.distanceMeters / 1000) * 10) / 10 : null,
    nearbyHospitalCount: hospitals.length,
    nearbySchoolCount: schools.length,
    pois: pois.slice(0, 12),
    sourceMode: aqiData || elevData || osmData ? "LIVE_OPEN_METEO_OSM" : "FALLBACK_ESTIMATE",
  };
}
