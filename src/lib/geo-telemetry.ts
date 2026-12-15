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
  { pattern: /whitefield|itpl/i, lat: 12.9698, lng: 77.75, label: "Whitefield, Bengaluru" },
  { pattern: /bagmane tech park|cv raman nagar/i, lat: 12.9795, lng: 77.6606, label: "Bagmane Tech Park, CV Raman Nagar" },
  { pattern: /indiranagar|100 feet road/i, lat: 12.9784, lng: 77.6408, label: "Indiranagar, Bengaluru" },
  { pattern: /koramangala/i, lat: 12.9352, lng: 77.6245, label: "Koramangala, Bengaluru" },
  { pattern: /bellandur|ecospace|ecoworld/i, lat: 12.9279, lng: 77.6762, label: "Bellandur / ORR, Bengaluru" },
  { pattern: /hsr layout|hsr/i, lat: 12.9121, lng: 77.6446, label: "HSR Layout, Bengaluru" },
  { pattern: /marathahalli/i, lat: 12.9592, lng: 77.6974, label: "Marathahalli, Bengaluru" },
  { pattern: /panathur|varthur|balagere/i, lat: 12.9389, lng: 77.7052, label: "Panathur / Varthur, Bengaluru" },
  { pattern: /manyata|hebbal/i, lat: 13.0458, lng: 77.6203, label: "Manyata / Hebbal, Bengaluru" },
  { pattern: /electronic city/i, lat: 12.8452, lng: 77.6602, label: "Electronic City, Bengaluru" },
  { pattern: /powai|hiranandani/i, lat: 19.1176, lng: 72.906, label: "Powai, Mumbai" },
  { pattern: /bandra|bkc/i, lat: 19.0607, lng: 72.8634, label: "Bandra / BKC, Mumbai" },
  { pattern: /andheri/i, lat: 19.1136, lng: 72.8697, label: "Andheri, Mumbai" },
  { pattern: /lower parel|worli/i, lat: 18.9977, lng: 72.8376, label: "Lower Parel, Mumbai" },
  { pattern: /cyber hub|cyber city|dlf phase/i, lat: 28.495, lng: 77.0895, label: "DLF Cyber City, Gurugram" },
  { pattern: /sohna road|sector 49|gurugram/i, lat: 28.4189, lng: 77.0438, label: "Gurugram" },
  { pattern: /noida sector 62|noida/i, lat: 28.6279, lng: 77.3649, label: "Noida" },
  { pattern: /gachibowli|financial district/i, lat: 17.4401, lng: 78.3489, label: "Gachibowli, Hyderabad" },
  { pattern: /hitec|madhapur|kondapur/i, lat: 17.4435, lng: 78.3772, label: "HITEC City, Hyderabad" },
  { pattern: /hinjewadi/i, lat: 18.5913, lng: 73.7389, label: "Hinjewadi, Pune" },
  { pattern: /kharadi|eon it park/i, lat: 18.5538, lng: 73.9477, label: "Kharadi, Pune" },
  { pattern: /wakad|baner/i, lat: 18.5987, lng: 73.7688, label: "Wakad / Baner, Pune" },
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

  // 2. Live nearby Metro/Transit/Hospitals/Schools via OSM Overpass API (within 2.5km)
  const overpassQuery = `[out:json][timeout:4];(node["station"="subway"](around:2500,${point.lat},${point.lng});node["railway"="station"](around:2500,${point.lat},${point.lng});node["amenity"="hospital"](around:2500,${point.lat},${point.lng});node["amenity"="school"](around:2000,${point.lat},${point.lng}););out body 25;`;
  const overpassUrl = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`;

  const [aqiData, elevData, osmData] = await Promise.all([
    fetchJsonWithTimeout<{
      current?: { us_aqi?: number; pm10?: number; pm2_5?: number };
    }>(aqiUrl, 3800),
    fetchJsonWithTimeout<{ elevation?: number[] }>(elevUrl, 3800),
    fetchJsonWithTimeout<{
      elements?: Array<{
        id: number;
        lat: number;
        lon: number;
        tags?: { name?: string; station?: string; railway?: string; amenity?: string };
      }>;
    }>(overpassUrl, 4500),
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
      if (!el.lat || !el.lon) continue;
      const distKm = haversineKm(point, { lat: el.lat, lng: el.lon, label: "" });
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
        lat: el.lat,
        lng: el.lon,
      });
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
