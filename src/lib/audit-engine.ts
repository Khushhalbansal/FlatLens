import { analyzeBrokerClickbaitAndCosts } from "./forensics";
import {
  computeCommuteReality,
  fetchHyperlocalTelemetry,
  geocodeIndianPlace,
  resolveExactListingPoint,
} from "./geo-telemetry";
import type { AuditInput, AuditReport, BulkAuditResult } from "./types";
import { parseListingInput } from "./url-parser";
import { findMatchingSociety } from "./vault-store";

export async function runPropertyTruthAudit(input: AuditInput): Promise<AuditReport> {
  const parsed = await parseListingInput(input);

  const [originGeo, destGeo, societyHistory] = await Promise.all([
    parsed.exactCoords
      ? resolveExactListingPoint(parsed.exactCoords, parsed.localityQuery, parsed.city)
      : geocodeIndianPlace(parsed.localityQuery, parsed.city),
    geocodeIndianPlace(input.workplace || parsed.city, parsed.city),
    findMatchingSociety(`${parsed.propertyTitle} ${parsed.localityQuery}`, parsed.city),
  ]);

  const telemetry = await fetchHyperlocalTelemetry(originGeo.point);
  const commute = await computeCommuteReality(
    originGeo.point,
    destGeo.point,
    parsed.city,
    parsed.claimedMetroMinutes,
    telemetry.nearestMetroName,
    telemetry.nearestMetroKm
  );

  const forensic = analyzeBrokerClickbaitAndCosts(
    parsed,
    commute,
    telemetry,
    societyHistory
  );

  return {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    auditedAt: new Date().toISOString(),
    city: parsed.city,
    portalSource: parsed.portalSource,
    originalUrl: parsed.originalUrl,
    propertyTitle: parsed.propertyTitle,
    locality: originGeo.point.label,
    bhkLabel: parsed.bhkLabel,
    propertyPoint: originGeo.point,
    workplacePoint: destGeo.point,
    truthScore: forensic.truthScore,
    riskTier: forensic.riskTier,
    subScores: forensic.subScores,
    commute,
    telemetry,
    flags: forensic.flags,
    societyHistory,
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
