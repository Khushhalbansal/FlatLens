import { analyzeBrokerClickbaitAndCosts } from "./forensics";
import {
  computeCommuteReality,
  fetchHyperlocalTelemetry,
  geocodeIndianPlace,
  resolveExactListingPoint,
} from "./geo-telemetry";
import type { AuditInput, AuditReport, BulkAuditResult, CommuteReality, TelemetrySnapshot } from "./types";
import { parseListingInput } from "./url-parser";
import { findLocalityAdvisory, findMatchingSociety, findNearbyAreaHazards } from "./vault-store";

const EMPTY_TELEMETRY: TelemetrySnapshot = {
  aqi: null,
  aqiCategory: "Unavailable",
  pm25: null,
  pm10: null,
  elevationMeters: null,
  surroundingMinElevation: null,
  elevationDeltaMeters: null,
  floodRisk: "Moderate",
  floodReason: "Location unverified — provide a specific society, road, or listing URL.",
  nearbyMetroCount: 0,
  nearbyRailwayCount: 0,
  nearbyBusCount: 0,
  nearestMetroName: null,
  nearestMetroKm: null,
  nearbyHospitalCount: 0,
  nearbySchoolCount: 0,
  nearbyCoachingCount: 0,
  nearbyCollegeCount: 0,
  nearbySupermarketCount: 0,
  nearbyMallCount: 0,
  nearbyShoppingCenterCount: 0,
  nearbyMarketCount: 0,
  nearbyPharmacyCount: 0,
  nearbyParkCount: 0,
  nearbyPoliceCount: 0,
  nearbyAreas: [],
  pois: [],
  sourceMode: "FALLBACK_ESTIMATE",
};

const EMPTY_COMMUTE: CommuteReality = {
  hasWorkplace: false,
  claimedMinutes: null,
  claimedText: "Not stated in listing",
  offPeakMinutes: 0,
  peakMinutes: 0,
  walkingToTransitMinutes: 0,
  distanceKm: 0,
  slowdownMultiplier: null,
  routeSummary: "Location unverified — enter a valid locality or adjust pin on the map.",
  chokepointWarning: "Location unverified",
  routeCoordinates: [],
  sourceMode: "NOT_APPLICABLE",
};

export async function runPropertyTruthAudit(input: AuditInput): Promise<AuditReport> {
  const parsed = await parseListingInput(input);
  const hasWorkplace = Boolean(input.workplace && input.workplace.trim().length > 1);

  const [originGeo, destGeo, societyHistory] = await Promise.all([
    parsed.exactCoords
      ? resolveExactListingPoint(parsed.exactCoords, parsed.localityQuery, parsed.city)
      : geocodeIndianPlace(parsed.localityQuery, parsed.city),
    hasWorkplace
      ? geocodeIndianPlace(input.workplace.trim(), parsed.city)
      : Promise.resolve(null),
    findMatchingSociety(`${parsed.propertyTitle} ${parsed.localityQuery}`, parsed.city),
  ]);

  const locationResolved =
    parsed.isUserOverridePin || originGeo.confidence !== "UNVERIFIED_LOCATION";

  const [telemetry, localityAdvisory, nearbyAreaHazards] = await Promise.all([
    locationResolved ? fetchHyperlocalTelemetry(originGeo.point) : Promise.resolve(EMPTY_TELEMETRY),
    findLocalityAdvisory(originGeo.point.label, parsed.city),
    locationResolved
      ? findNearbyAreaHazards(originGeo.point.label, parsed.city, societyHistory?.id)
      : Promise.resolve(null),
  ]);

  const nearestTransitPoi =
    telemetry.pois.find(
      (p) => p.category === "railway" || p.category === "metro" || p.category === "bus"
    ) ?? null;
  const destResolved =
    destGeo && destGeo.confidence !== "UNVERIFIED_LOCATION" ? destGeo.point : null;

  const commute = locationResolved
    ? await computeCommuteReality(
        originGeo.point,
        destResolved,
        parsed.city,
        parsed.claimedMetroMinutes,
        telemetry.nearestMetroName,
        telemetry.nearestMetroKm,
        nearestTransitPoi ? { lat: nearestTransitPoi.lat, lng: nearestTransitPoi.lng } : null
      )
    : EMPTY_COMMUTE;

  const forensic = analyzeBrokerClickbaitAndCosts(
    parsed,
    commute,
    telemetry,
    societyHistory,
    locationResolved
  );

  const cleanLocalityParts: string[] = [];
  const seenLocality = new Set<string>();
  for (const part of originGeo.point.label.split(",")) {
    const trimmed = part.replace(/\s+/g, " ").trim();
    if (!trimmed) continue;
    const norm = trimmed.toLowerCase();
    if (seenLocality.has(norm)) continue;
    seenLocality.add(norm);
    cleanLocalityParts.push(trimmed);
  }
  const cleanLocality = cleanLocalityParts.join(", ") || originGeo.point.label;

  return {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    auditedAt: new Date().toISOString(),
    city: parsed.city,
    portalSource: parsed.portalSource,
    originalUrl: parsed.originalUrl,
    propertyTitle: parsed.propertyTitle,
    locality: cleanLocality,
    locationConfidence: parsed.isUserOverridePin ? "EXACT_BUILDING_GPS" : originGeo.confidence,
    locationResolved,
    bhkLabel: parsed.bhkLabel,
    areaSqFt: parsed.areaSqFt,
    imageUrls: parsed.imageUrls,
    propertyPoint: { ...originGeo.point, label: cleanLocality },
    workplacePoint: destResolved,
    truthScore: forensic.truthScore,
    riskTier: forensic.riskTier,
    subScores: forensic.subScores,
    scoreCompleteness: forensic.scoreCompleteness,
    commute,
    telemetry,
    flags: forensic.flags,
    societyHistory,
    nearbyAreaHazards,
    localityAdvisory: societyHistory ? null : localityAdvisory,
    monthlyCost: forensic.monthlyCost,
    verdictSummary: forensic.verdictSummary,
  };
}

export async function runBulkTruthAudit(inputs: AuditInput[]): Promise<BulkAuditResult> {
  const limited = inputs.slice(0, 12);
  // Concurrency 2 avoids public Nominatim bursts and stays well inside serverless timeouts
  const reports: AuditReport[] = [];
  for (let i = 0; i < limited.length; i += 2) {
    const chunk = limited.slice(i, i + 2);
    const settled = await Promise.allSettled(chunk.map((item) => runPropertyTruthAudit(item)));
    for (const s of settled) {
      if (s.status === "fulfilled") reports.push(s.value);
    }
  }

  let winnerId: string | null = null;
  let worstTrapId: string | null = null;

  if (reports.length > 0) {
    const sortedByBest = [...reports].sort((a, b) => {
      const scoreDiff = b.truthScore - a.truthScore;
      if (Math.abs(scoreDiff) >= 6) return scoreDiff;
      return a.monthlyCost.totalTrueMonthly - b.monthlyCost.totalTrueMonthly;
    });
    winnerId = sortedByBest[0].id;
    worstTrapId = sortedByBest[sortedByBest.length - 1].id;
  }

  return {
    workplace: limited[0]?.workplace || "City Hub",
    city: limited[0]?.city || "Bengaluru",
    auditedAt: new Date().toISOString(),
    winnerId,
    worstTrapId,
    reports,
  };
}
