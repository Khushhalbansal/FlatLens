export type CityName =
  | "Bengaluru"
  | "Mumbai"
  | "Delhi NCR"
  | "Hyderabad"
  | "Pune";

export type PortalSource =
  | "NoBroker"
  | "99acres"
  | "MagicBricks"
  | "Housing.com"
  | "Direct / WhatsApp";

export type RiskTier = "LOW RISK" | "MODERATE RISK" | "HIGH RISK";

export interface GeoPoint {
  lat: number;
  lng: number;
  label: string;
}

export interface NearbyPOI {
  id: string;
  name: string;
  category:
    | "metro"
    | "bus"
    | "hospital"
    | "pharmacy"
    | "school"
    | "supermarket"
    | "mall"
    | "market"
    | "park";
  distanceMeters: number;
  walkMinutes?: number;
  autoMinutes?: number;
  lat: number;
  lng: number;
  googleMapsUrl?: string;
}

export interface CommuteReality {
  claimedMinutes: number | null;
  claimedText: string;
  offPeakMinutes: number;
  peakMinutes: number;
  walkingToTransitMinutes: number;
  distanceKm: number;
  slowdownMultiplier: number | null;
  routeSummary: string;
  chokepointWarning: string;
  routeCoordinates: [number, number][];
  sourceMode: "LIVE_GOOGLE_MAPS" | "LIVE_OSRM" | "HAVERSINE_ESTIMATE";
}

export interface TelemetrySnapshot {
  aqi: number | null;
  aqiCategory: string;
  pm25: number | null;
  pm10: number | null;
  elevationMeters: number | null;
  surroundingMinElevation: number | null;
  elevationDeltaMeters: number | null;
  floodRisk: "Low" | "Moderate" | "High";
  floodReason: string;
  nearbyMetroCount: number;
  nearestMetroName: string | null;
  nearestMetroKm: number | null;
  nearbyHospitalCount: number;
  nearbySchoolCount: number;
  nearbySupermarketCount: number;
  nearbyMallCount: number;
  nearbyMarketCount: number;
  nearbyPharmacyCount: number;
  nearbyParkCount: number;
  nearbyAreas: string[];
  pois: NearbyPOI[];
  sourceMode: "LIVE_GOOGLE_MAPS" | "LIVE_OPEN_METEO_OSM" | "FALLBACK_ESTIMATE";
}

export interface ForensicFlag {
  id: string;
  category: "PRICE_BAIT" | "COMMUTE_LIE" | "BROKER_CLICKBAIT" | "LEGAL_TRAP" | "ENV_HAZARD";
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
}

export interface SocietyHazardRecord {
  id: string;
  societyName: string;
  locality: string;
  city: CityName;
  moldReports: number;
  pestSeverity: "Low" | "Moderate" | "High";
  waterTankerMonthsPerYear: number;
  waterTankerWindow: string;
  avgDepositReturnPct: number;
  avgDepositReturnDays: number;
  noiseLevel: "Quiet" | "Moderate" | "High (Traffic/Construction)";
  powerBackup: string;
  reportCount: number;
  verifiedSubmissions: number;
  dataOrigin: "Seeded Community Baseline" | "Community Verified";
  recentNotes: Array<{
    id: string;
    authorTag: string;
    createdAt: string;
    moldIssue: boolean;
    pestIssue: boolean;
    depositReturnedPct: number;
    tankerMonths: number;
    comment: string;
    evidenceUrls?: string[];
  }>;
}

export interface TrueMonthlyCost {
  advertisedRent: number;
  hiddenMaintenance: number;
  maintenanceStatus: "included" | "explicit" | "estimated_hidden";
  amortizedBrokerage: number;
  peakCommuteMonthly: number;
  waterTankerMonthlyAvg: number;
  depositAmount: number;
  depositOpportunityCost: number;
  totalTrueMonthly: number;
  hiddenInflationPct: number;
}

export interface AuditInput {
  listingInput: string;
  workplace: string;
  city: CityName;
  advertisedRent?: number;
  maintenance?: number;
  maintenanceIncluded?: boolean;
  deposit?: number;
  brokerageMonths?: number;
  claimedMetroMinutes?: number;
  listingText?: string;
}

export interface AuditReport {
  id: string;
  auditedAt: string;
  city: CityName;
  portalSource: PortalSource;
  originalUrl?: string;
  propertyTitle: string;
  locality: string;
  bhkLabel: string;
  propertyPoint: GeoPoint;
  workplacePoint: GeoPoint;
  truthScore: number;
  riskTier: RiskTier;
  subScores: {
    commuteHonesty: number;
    environmentalSafety: number;
    priceTransparency: number;
    societyHealth: number;
  };
  commute: CommuteReality;
  telemetry: TelemetrySnapshot;
  flags: ForensicFlag[];
  societyHistory: SocietyHazardRecord | null;
  monthlyCost: TrueMonthlyCost;
  verdictSummary: string;
}

export interface BulkAuditResult {
  workplace: string;
  city: CityName;
  auditedAt: string;
  winnerId: string | null;
  worstTrapId: string | null;
  reports: AuditReport[];
}

export interface LeaseTrapItem {
  id: string;
  clauseTitle: string;
  matchedExcerpt: string;
  severity: "high" | "medium" | "low";
  estimatedFinancialRiskInr: number;
  whyDangerous: string;
  fairCounterClause: string;
}

export interface LeaseAnalysisResult {
  riskScore: number;
  verdict: "FAIR AGREEMENT" | "NEEDS NEGOTIATION" | "PREDATORY / HIGH RISK";
  totalEstimatedExposureInr: number;
  traps: LeaseTrapItem[];
  safeSignals: string[];
  summary: string;
}
