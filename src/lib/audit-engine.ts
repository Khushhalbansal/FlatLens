import { analyzeBrokerClickbaitAndCosts } from "./forensics";
import {
  computeCommuteReality,
  fetchHyperlocalTelemetry,
  geocodeIndianPlace,
  resolveExactListingPoint,
} from "./geo-telemetry";
import type { AuditInput, AuditReport, BulkAuditResult } from "./types";
import { parseListingInput } from "./url-parser";
import { findLocalityAdvisory, findMatchingSociety } from "./vault-store";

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

  const [telemetry, localityAdvisory] = await Promise.all([
    fetchHyperlocalTelemetry(originGeo.point),
    findLocalityAdvisory(originGeo.point.label, parsed.city),
  ]);

  const nearestTransitPoi = telemetry.pois.find((p) => p.category === "metro" || p.category === "bus") ?? null;

  const commute = await computeCommuteReality(
    originGeo.point,
    destGeo ? destGeo.point : null,
    parsed.city,
    parsed.claimedMetroMinutes,
    telemetry.nearestMetroName,
    telemetry.nearestMetroKm,
    nearestTransitPoi ? { lat: nearestTransitPoi.lat, lng: nearestTransitPoi.lng } : null
  );

  const forensic = analyzeBrokerClickbaitAndCosts(
    parsed,
    commute,
    telemetry,
    societyHistory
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
    bhkLabel: parsed.bhkLabel,
    areaSqFt: parsed.areaSqFt,
    propertyPoint: { ...originGeo.point, label: cleanLocality },
    workplacePoint: destGeo ? destGeo.point : null,
    truthScore: forensic.truthScore,
    riskTier: forensic.riskTier,
    subScores: forensic.subScores,
    scoreCompleteness: forensic.scoreCompleteness,
    commute,
    telemetry,
    flags: forensic.flags,
    societyHistory,
    localityAdvisory: societyHistory ? null : localityAdvisory,
    monthlyCost: forensic.monthlyCost,
    verdictSummary: forensic.verdictSummary,
  };
}

export async function runBulkTruthAudit(inputs: AuditInput[]): Promise<BulkAuditResult> {
  const limited = inputs.slice(0, 12);
  // Run in small batches of 3 to avoid external free API throttling
  const reports: AuditReport[] = [];
  for (let i = 0; i < limited.length; i += 3) {
    const chunk = limited.slice(i, i + 3);
    const results = await Promise.all(chunk.map((item) => runPropertyTruthAudit(item)));
    reports.push(...results);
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
