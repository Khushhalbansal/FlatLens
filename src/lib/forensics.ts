import type {
  AuditReport,
  CommuteReality,
  ForensicFlag,
  RiskTier,
  SocietyHazardRecord,
  TelemetrySnapshot,
  TrueMonthlyCost,
} from "./types";
import type { ParsedListing } from "./url-parser";

export function analyzeBrokerClickbaitAndCosts(
  parsed: ParsedListing,
  commute: CommuteReality,
  telemetry: TelemetrySnapshot,
  societyHistory: SocietyHazardRecord | null
): {
  flags: ForensicFlag[];
  monthlyCost: TrueMonthlyCost;
  truthScore: number;
  riskTier: RiskTier;
  subScores: AuditReport["subScores"];
  verdictSummary: string;
} {
  const flags: ForensicFlag[] = [];
  const text = parsed.combinedRawText;

  // 1. Commute Lie Detector
  if (commute.claimedMinutes && commute.peakMinutes > commute.claimedMinutes * 1.6) {
    flags.push({
      id: "commute-lie",
      category: "COMMUTE_LIE",
      severity: commute.peakMinutes > commute.claimedMinutes * 2.4 ? "high" : "medium",
      title: `Commute Claim Inflated (${commute.slowdownMultiplier}x slower at peak)`,
      detail: `Ad claims ${commute.claimedMinutes} min, but actual OSRM road corridor + peak congestion takes ~${commute.peakMinutes} min via ${commute.chokepointWarning}.`,
    });
  } else if (
    commute.claimedMinutes &&
    telemetry.nearestMetroKm !== null &&
    telemetry.nearestMetroKm > 1.2 &&
    /walk.*metro|metro.*walk/i.test(text)
  ) {
    flags.push({
      id: "metro-walk-exaggeration",
      category: "COMMUTE_LIE",
      severity: "medium",
      title: "Unrealistic 'Walking Distance to Metro' Claim",
      detail: `Nearest OpenStreetMap transit station (${telemetry.nearestMetroName}) is ${telemetry.nearestMetroKm} km away (~${commute.walkingToTransitMinutes} min walk in peak heat/rain).`,
    });
  }

  // 2. Scam & Broker Clickbait Patterns
  if (/\b(token\s*(?:advance|money)|visit\s*(?:fee|charge)|gate\s*pass\s*(?:fee|charge)|army\s*officer|transferring\s*urgently)\b/i.test(text)) {
    flags.push({
      id: "advance-scam-bait",
      category: "BROKER_CLICKBAIT",
      severity: "high",
      title: "High-Risk Token / Visit-Fee Scam Signal",
      detail:
        "Listing text matches common Indian rental scam patterns (demanding advance token/visit fees before physical inspection or claiming urgent NRI/military transfer).",
    });
  }

  if (/\b(gorgeous|luxury\s*at\s*throwaway|hurry\s*only\s*1\s*left|immediate\s*shifting\s*only|photos\s*for\s*reference)\b/i.test(text)) {
    flags.push({
      id: "broker-bait-copy",
      category: "BROKER_CLICKBAIT",
      severity: "medium",
      title: "Generic Broker Lead-Trap Phrasing",
      detail:
        "Contains classic urgency/reference-photo bait used to capture tenant phone numbers for alternative higher-rent units.",
    });
  }

  // 3. Price & Maintenance Bait
  const estimatedHiddenMaintenance = parsed.maintenanceIncluded
    ? 0
    : parsed.maintenance > 0
    ? parsed.maintenance
    : parsed.advertisedRent >= 30000
    ? Math.round(parsed.advertisedRent * 0.11)
    : Math.round(parsed.advertisedRent * 0.08);

  if (parsed.maintenanceIncluded) {
    // Explicit "maintenance included" -> ₹0 hidden maintenance surcharge
  } else if (parsed.maintenance === 0) {
    flags.push({
      id: "hidden-maintenance",
      category: "PRICE_BAIT",
      severity: "medium",
      title: "Maintenance Charges Omitted from Headline Rent",
      detail: `Headline ₹${parsed.advertisedRent.toLocaleString("en-IN")} omits gated-society maintenance (estimated ~₹${estimatedHiddenMaintenance.toLocaleString("en-IN")}/mo). Confirm whether maintenance is included.`,
    });
  } else if (parsed.maintenance >= parsed.advertisedRent * 0.15) {
    flags.push({
      id: "high-maintenance",
      category: "PRICE_BAIT",
      severity: "medium",
      title: "Steep Society Maintenance Surcharge",
      detail: `₹${parsed.maintenance.toLocaleString("en-IN")}/mo maintenance adds ${Math.round(
        (parsed.maintenance / parsed.advertisedRent) * 100
      )}% on top of base rent.`,
    });
  }

  if (parsed.deposit >= parsed.advertisedRent * 6) {
    flags.push({
      id: "excessive-deposit",
      category: "LEGAL_TRAP",
      severity: "high",
      title: `Heavy Security Deposit Lock-in (${Math.round(parsed.deposit / parsed.advertisedRent)} months)`,
      detail: `₹${parsed.deposit.toLocaleString("en-IN")} deposit ties up substantial capital. Standard Model Tenancy Act benchmark is 2 months; negotiate down or verify deposit return track record.`,
    });
  }

  // 4. Environmental & Society Hazard Flags
  if (telemetry.floodRisk === "High") {
    flags.push({
      id: "flood-basin-risk",
      category: "ENV_HAZARD",
      severity: "high",
      title: "Monsoon Waterlogging / Low-Elevation Risk",
      detail: telemetry.floodReason,
    });
  }
  if (telemetry.aqi !== null && telemetry.aqi > 150) {
    flags.push({
      id: "poor-aqi",
      category: "ENV_HAZARD",
      severity: telemetry.aqi > 200 ? "high" : "medium",
      title: `Elevated Air Pollution (${telemetry.aqi} US AQI · ${telemetry.aqiCategory})`,
      detail: `Live Open-Meteo reading shows PM2.5 at ${telemetry.pm25 ?? "N/A"} µg/m³. Consider HEPA filtration and window orientation away from main arterial roads.`,
    });
  }

  if (societyHistory) {
    if (societyHistory.moldReports >= 2) {
      flags.push({
        id: "society-mold",
        category: "ENV_HAZARD",
        severity: societyHistory.moldReports >= 4 ? "high" : "medium",
        title: `Recurring Monsoon Mold / Seepage (${societyHistory.moldReports} reports)`,
        detail: `Tenants reported damp walls/seepage in ${societyHistory.societyName}. Inspect bathroom ceilings, balcony walls, and top-floor waterproofing.`,
      });
    }
    if (societyHistory.waterTankerMonthsPerYear >= 3) {
      flags.push({
        id: "water-tanker",
        category: "PRICE_BAIT",
        severity: societyHistory.waterTankerMonthsPerYear >= 5 ? "high" : "medium",
        title: `Heavy Water Tanker Dependency (${societyHistory.waterTankerMonthsPerYear} mo/yr)`,
        detail: `Tanker surcharges commonly apply during ${societyHistory.waterTankerWindow}, adding hidden monthly utility spikes.`,
      });
    }
    if (societyHistory.avgDepositReturnPct < 75) {
      flags.push({
        id: "deposit-deduction",
        category: "LEGAL_TRAP",
        severity: "high",
        title: `Low Avg Deposit Return (${societyHistory.avgDepositReturnPct}%)`,
        detail: `Past tenants report heavy move-out deductions averaging ${100 - societyHistory.avgDepositReturnPct}% withheld (${societyHistory.avgDepositReturnDays} days settlement).`,
      });
    }
  }

  // 5. True Monthly Cost Breakdown
  const maintenanceStatus: TrueMonthlyCost["maintenanceStatus"] = parsed.maintenanceIncluded
    ? "included"
    : parsed.maintenance > 0
    ? "explicit"
    : "estimated_hidden";
  const hiddenMaintenance = parsed.maintenanceIncluded
    ? 0
    : parsed.maintenance > 0
    ? parsed.maintenance
    : estimatedHiddenMaintenance;
  const amortizedBrokerage = Math.round((parsed.advertisedRent * parsed.brokerageMonths) / 11);
  // Monthly commute estimate (22 working days * round-trip cost scaled by distance)
  const dailyRoundTripInr = Math.max(60, Math.min(480, Math.round(commute.distanceKm * 18 + 30)));
  const peakCommuteMonthly = dailyRoundTripInr * 22;
  const waterTankerMonthlyAvg = societyHistory
    ? Math.round((societyHistory.waterTankerMonthsPerYear / 12) * 3800)
    : parsed.city === "Bengaluru"
    ? 950
    : 450;
  // Opportunity cost of deposit @ 7% FD/arbitrage yield
  const depositOpportunityCost = Math.round((parsed.deposit * 0.07) / 12);

  const totalTrueMonthly =
    parsed.advertisedRent +
    hiddenMaintenance +
    amortizedBrokerage +
    peakCommuteMonthly +
    waterTankerMonthlyAvg +
    depositOpportunityCost;

  const hiddenInflationPct =
    Math.round(((totalTrueMonthly - parsed.advertisedRent) / parsed.advertisedRent) * 1000) / 10;

  // 6. Scoring Engine (0-100)
  let commuteHonesty = 90;
  if (commute.slowdownMultiplier && commute.slowdownMultiplier > 1.5) {
    commuteHonesty -= Math.min(55, Math.round((commute.slowdownMultiplier - 1) * 18));
  }
  if (commute.peakMinutes > 45) commuteHonesty -= 15;
  commuteHonesty = Math.max(20, Math.min(98, commuteHonesty));

  let environmentalSafety = 92;
  if (telemetry.floodRisk === "High") environmentalSafety -= 34;
  else if (telemetry.floodRisk === "Moderate") environmentalSafety -= 12;
  if (telemetry.aqi !== null) {
    if (telemetry.aqi > 200) environmentalSafety -= 30;
    else if (telemetry.aqi > 150) environmentalSafety -= 20;
    else if (telemetry.aqi > 100) environmentalSafety -= 10;
  }
  environmentalSafety = Math.max(18, Math.min(98, environmentalSafety));

  let priceTransparency = 92;
  if (!parsed.maintenanceIncluded && parsed.maintenance === 0) priceTransparency -= 12;
  if (parsed.brokerageMonths >= 1) priceTransparency -= 10;
  if (parsed.deposit >= parsed.advertisedRent * 6) priceTransparency -= 16;
  if (hiddenInflationPct > 35) priceTransparency -= 12;
  if (flags.some((f) => f.id === "advance-scam-bait")) priceTransparency -= 35;
  priceTransparency = Math.max(15, Math.min(98, priceTransparency));

  let societyHealth = 82;
  if (societyHistory) {
    societyHealth = 92;
    societyHealth -= societyHistory.moldReports * 5;
    societyHealth -= societyHistory.waterTankerMonthsPerYear * 4;
    if (societyHistory.avgDepositReturnPct < 80) {
      societyHealth -= Math.round((85 - societyHistory.avgDepositReturnPct) * 0.8);
    }
    if (societyHistory.pestSeverity === "High") societyHealth -= 14;
    else if (societyHistory.pestSeverity === "Moderate") societyHealth -= 6;
  }
  societyHealth = Math.max(15, Math.min(98, societyHealth));

  let truthScore = Math.round(
    commuteHonesty * 0.25 +
      environmentalSafety * 0.25 +
      priceTransparency * 0.25 +
      societyHealth * 0.25
  );

  // Hard cap score when explicit scam-bait signals are detected
  if (flags.some((f) => f.id === "advance-scam-bait")) {
    truthScore = Math.min(truthScore, 42);
  }

  const riskTier: RiskTier =
    truthScore >= 76 ? "LOW RISK" : truthScore >= 55 ? "MODERATE RISK" : "HIGH RISK";

  const verdictSummary =
    riskTier === "LOW RISK"
      ? `Solid fundamentals, but verify the true monthly outflow of ₹${totalTrueMonthly.toLocaleString("en-IN")}/mo (+${hiddenInflationPct}% above headline rent).`
      : riskTier === "MODERATE RISK"
      ? `Proceed with caution: ${flags.length} flag(s) detected and true monthly cost runs +${hiddenInflationPct}% above the advertised rent.`
      : `High Risk Alert: Major commute, pricing, scam, or hazard red flags detected—do not transfer any advance without physical verification.`;

  return {
    flags,
    monthlyCost: {
      advertisedRent: parsed.advertisedRent,
      hiddenMaintenance,
      maintenanceStatus,
      amortizedBrokerage,
      peakCommuteMonthly,
      waterTankerMonthlyAvg,
      depositAmount: parsed.deposit,
      depositOpportunityCost,
      totalTrueMonthly,
      hiddenInflationPct,
    },
    truthScore,
    riskTier,
    subScores: {
      commuteHonesty,
      environmentalSafety,
      priceTransparency,
      societyHealth,
    },
    verdictSummary,
  };
}
