import type { LeaseAnalysisResult, LeaseTrapItem } from "./types";

interface LeaseRule {
  id: string;
  clauseTitle: string;
  pattern: RegExp;
  severity: "high" | "medium" | "low";
  estimatedFinancialRiskInr?: number;
  whyDangerous: string;
  fairCounterClause: string;
}

const LEASE_RULES: Array<
  Omit<LeaseRule, "estimatedFinancialRiskInr"> & { rentMonths?: number; fixedRiskInr?: number }
> = [
  {
    id: "painting-deduction",
    clauseTitle: "Blanket 1-Month Painting / Cleaning Deduction",
    pattern:
      /(?:one\s*month|1\s*month|full\s*month|mandatory|automatic).{0,45}(?:paint(?:ing)?|whitewash|deep\s*clean)/i,
    severity: "high",
    rentMonths: 1,
    whyDangerous:
      "Landlords routinely deduct an entire month's rent for painting even after a clean 11-month stay, regardless of actual wall condition.",
    fairCounterClause:
      "Tenant shall hand over the premises in clean condition subject to normal wear and tear. Any painting or repair deduction shall be strictly limited to actual itemized third-party receipts for damage beyond normal wear and tear.",
  },
  {
    id: "lock-in-forfeit",
    clauseTitle: "One-Sided Lock-In Deposit Forfeiture",
    pattern:
      /(?:lock[- ]?in|minimum\s*stay).{0,80}(?:forfeit|entire\s*deposit|remaining\s*months|pay\s*full\s*rent|lost\s*on\s*early\s*exit)/i,
    severity: "high",
    rentMonths: 3,
    whyDangerous:
      "Allows the landlord to forfeit your full security deposit or demand remaining lock-in rent even if you relocate due to job loss or major plumbing/seepage defects.",
    fairCounterClause:
      "Lock-in period shall apply symmetrically to both Landlord and Tenant. Tenant may exit early without penalty if major structural, water, or electrical defects remain unresolved for 14 days after written notice, or by finding a replacement tenant.",
  },
  {
    id: "high-escalation",
    clauseTitle: "Excessive Annual Rent Escalation (>= 10%)",
    pattern:
      /(?:10\s*%|12\s*%|15\s*%|ten\s*percent|twelve\s*percent).{0,45}(?:escalat|increas|hike|renew)/i,
    severity: "medium",
    rentMonths: 1.2,
    whyDangerous:
      "A mandatory 10–15% yearly hike compounds far above inflation and locks you into above-market rent on renewal.",
    fairCounterClause:
      "Upon mutual renewal after 11 months, rent escalation shall not exceed 5%–7% or prevailing society market rent, whichever is lower.",
  },
  {
    id: "asymmetric-notice",
    clauseTitle: "Asymmetric Notice Period or Unilateral Eviction",
    pattern:
      /(?:(?:15|7)\s*days?\s*notice\s*by\s*(?:owner|landlord)|evict\s*without\s*reason|landlord\s*may\s*terminate\s*at\s*any\s*time|vacate\s*immediately\s*without\s*notice)/i,
    severity: "high",
    rentMonths: 1,
    whyDangerous:
      "Lets the landlord ask you to vacate abruptly while requiring 1–2 months' notice from you.",
    fairCounterClause:
      "Both Landlord and Tenant shall provide an identical, mutual 60-day (or 30-day) written notice period after any lock-in period.",
  },
  {
    id: "unannounced-entry",
    clauseTitle: "Unrestricted Landlord Entry / Privacy Violation",
    pattern:
      /(?:right\s*to\s*enter\s*at\s*any\s*time|inspect\s*without\s*(?:prior\s*)?notice|retain\s*duplicate\s*key)/i,
    severity: "medium",
    fixedRiskInr: 0,
    whyDangerous:
      "Gives the landlord or broker permission to enter your flat unannounced or hold active keys without consent.",
    fairCounterClause:
      "Landlord or authorized representative may inspect the premises only with at least 24 hours' prior written/WhatsApp notice and in the Tenant's presence during reasonable daytime hours.",
  },
  {
    id: "structural-repair-shift",
    clauseTitle: "Structural & Major Plumbing Repairs Shifted to Tenant",
    pattern:
      /(?:all\s*repairs|any\s*repair|seepage|plumbing|geyser|electrical\s*fault).{0,50}(?:borne\s*by\s*tenant|tenant['’]?s\s*cost|sole\s*responsibility\s*of\s*tenant)/i,
    severity: "high",
    fixedRiskInr: 25000,
    whyDangerous:
      "Makes you pay for pre-existing seepage, pipeline leaks, or structural wear that legally belong to the property owner.",
    fairCounterClause:
      "Minor consumable replacements (bulbs, tap washers under ₹500) shall be borne by Tenant. All structural, seepage, concealed plumbing, and major appliance repairs shall be borne by Landlord.",
  },
  {
    id: "delayed-deposit-return",
    clauseTitle: "Vague or Delayed Security Deposit Refund Timeline",
    pattern:
      /(?:deposit\s*(?:shall\s*be\s*)?refund(?:ed)?\s*(?:within\s*(?:30|45|60|90)\s*days|after\s*deducting|in\s*due\s*course))/i,
    severity: "high",
    rentMonths: 1.5,
    whyDangerous:
      "Once you hand over keys and leave the city, chasing a deposit for 30–60 days leads to arbitrary cuts and ghosting.",
    fairCounterClause:
      "Security deposit shall be refunded via NEFT/RTGS/UPI on the exact date of key handover during joint exit inspection, subject only to verified unpaid utility bills.",
  },
  {
    id: "advance-token-nonrefundable",
    clauseTitle: "Non-Refundable Token Advance Trap",
    pattern:
      /(?:token\s*(?:amount|advance)|booking\s*amount).{0,50}(?:non[- ]?refundable|forfeited)/i,
    severity: "high",
    fixedRiskInr: 25000,
    whyDangerous:
      "If the landlord rejects your draft clauses or hides society rules after taking a token, you lose the entire booking amount.",
    fairCounterClause:
      "Token advance is 100% refundable if the formal lease agreement is not mutually executed within 7 days or if undisclosed society restrictions emerge.",
  },
  {
    id: "society-move-charges",
    clauseTitle: "Hidden Society Move-In / Move-Out Fees",
    pattern:
      /(?:move[- ]?in|shifting|elevator\s*usage|society\s*transfer)\s*(?:charge|fee|levy)/i,
    severity: "low",
    fixedRiskInr: 8000,
    whyDangerous:
      "Many gated societies charge ₹3,000–₹10,000 non-refundable shifting fees that brokers fail to mention upfront.",
    fairCounterClause:
      "Any society move-in or administrative shifting charges shall be split 50/50 or borne by Landlord, and disclosed prior to agreement signing.",
  },
];

function extractLeaseRentInr(text: string): number {
  const m = text.match(/(?:monthly\s*)?rent\s*(?:of|is|:|-)?\s*(?:₹|rs\.?|inr)?\s*([\d,]{4,7})/i)
    || text.match(/(?:₹|rs\.?|inr)\s*([\d,]{4,7})\s*(?:\/|\s*per)?\s*month/i);
  if (m?.[1]) {
    const val = Number.parseInt(m[1].replace(/,/g, ""), 10);
    if (val >= 3000 && val <= 500_000) return val;
  }
  return 30000;
}

export function scanLeaseAgreement(rawText: string, overrideRent?: number): LeaseAnalysisResult {
  const text = rawText.trim();
  const baseRent =
    overrideRent && Number.isFinite(overrideRent) && overrideRent >= 3000
      ? overrideRent
      : extractLeaseRentInr(text);
  const traps: LeaseTrapItem[] = [];

  for (const rule of LEASE_RULES) {
    const match = text.match(rule.pattern);
    if (match) {
      const idx = match.index ?? 0;
      const preceding = text.slice(Math.max(0, idx - 32), idx);
      // Skip explicit negations like "no painting deduction applies" or "without lock-in forfeiture"
      if (/\b(?:no|not|nil|zero|never|without|waived|no\s+mandatory)\b[^.\n]{0,18}$/i.test(preceding)) {
        continue;
      }
      const start = Math.max(0, idx - 35);
      const end = Math.min(text.length, idx + match[0].length + 45);
      const excerpt = (start > 0 ? "…" : "") + text.slice(start, end).trim() + (end < text.length ? "…" : "");
      const estimatedFinancialRiskInr =
        rule.rentMonths !== undefined
          ? Math.round(baseRent * rule.rentMonths)
          : rule.fixedRiskInr ?? 0;

      traps.push({
        id: rule.id,
        clauseTitle: rule.clauseTitle,
        matchedExcerpt: excerpt,
        severity: rule.severity,
        estimatedFinancialRiskInr,
        whyDangerous: rule.whyDangerous,
        fairCounterClause: rule.fairCounterClause,
      });
    }
  }

  // Check missing PAN / HRA protection
  if (!/\bpan\b/i.test(text) && text.length > 120) {
    const trimmedRisk = Math.round(baseRent);
    traps.push({
      id: "missing-pan-hra",
      clauseTitle: "Landlord PAN Missing (HRA Tax Exemption Risk)",
      matchedExcerpt: "No Landlord PAN clause detected in draft text.",
      severity: "medium",
      estimatedFinancialRiskInr: Math.min(45000, trimmedRisk),
      whyDangerous:
        "If annual rent exceeds ₹1,00,000 (₹8,333/mo), your employer requires the Landlord's PAN to claim HRA tax exemption.",
      fairCounterClause:
        "Landlord shall provide a valid PAN copy and signed rent receipts within 7 days of agreement execution for Tenant's HRA tax compliance.",
    });
  }

  const safeSignals: string[] = [];
  if (/\b(?:normal\s*wear\s*and\s*tear)\b/i.test(text)) {
    safeSignals.push("Explicit 'normal wear and tear' protection present.");
  }
  if (/\b(?:key\s*handover|at\s*the\s*time\s*of\s*vacating)\b/i.test(text)) {
    safeSignals.push("Ties deposit refund to key handover date.");
  }
  if (/\b(?:24\s*hours?\s*prior\s*notice|prior\s*intimation)\b/i.test(text)) {
    safeSignals.push("Includes prior-notice privacy protection for inspections.");
  }
  if (/\bpan\b/i.test(text)) {
    safeSignals.push("References Landlord PAN for HRA compliance.");
  }

  const totalEstimatedExposureInr = traps.reduce(
    (sum, t) => sum + t.estimatedFinancialRiskInr,
    0
  );

  let riskScore = 15;
  for (const t of traps) {
    riskScore += t.severity === "high" ? 22 : t.severity === "medium" ? 12 : 6;
  }
  riskScore = Math.min(98, Math.max(8, riskScore - safeSignals.length * 5));

  const verdict: LeaseAnalysisResult["verdict"] =
    riskScore >= 60
      ? "PREDATORY / HIGH RISK"
      : riskScore >= 32
      ? "NEEDS NEGOTIATION"
      : "FAIR AGREEMENT";

  const summary =
    traps.length === 0
      ? "No classic Indian tenancy trap phrases matched. Still confirm Landlord PAN, exact exit-day deposit refund, and joint move-in photo inventory."
      : `Detected ${traps.length} risky clause(s) with ~₹${totalEstimatedExposureInr.toLocaleString(
          "en-IN"
        )} in potential hidden deposit/exit exposure. Copy the fair counter-clauses below before signing.`;

  return {
    riskScore,
    verdict,
    totalEstimatedExposureInr,
    traps,
    safeSignals,
    summary,
  };
}
