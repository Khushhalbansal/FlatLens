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

export type RiskTier = "LOW RISK" | "MODERATE RISK" | "HIGH RISK" | "INSUFFICIENT DATA";

export type CostLineStatus =
  | "VERIFIED_LISTING"
  | "USER_OVERRIDE"
  | "CITY_BENCHMARK"
  | "NOT_PROVIDED";

export type LocationConfidence =
  | "EXACT_BUILDING_GPS"
  | "STREET_LANDMARK_MATCH"
  | "WEB_SEARCH_REFINED"
  | "SUBURB_CENTROID_APPROX"
  | "UNVERIFIED_LOCATION";

export interface GeoPoint {
  lat: number;
  lng: number;
  label: string;
}

export type POICategory =
  | "railway"
  | "metro"
  | "bus"
  | "hospital"
  | "pharmacy"
  | "school"
  | "coaching"
  | "college"
  | "supermarket"
  | "mall"
  | "shopping_center"
  | "market"
  | "park"
  | "police";

export interface NearbyPOI {
  id: string;
  name: string;
  category: POICategory;
  subType?: string;
  distanceMeters: number;
  walkMinutes?: number;
  autoMinutes?: number;
  lat: number;
  lng: number;
  googleMapsUrl?: string;
  source?: "live" | "regional_anchor";
}

export interface CommuteReality {
  hasWorkplace: boolean;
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
  sourceMode: "LIVE_GOOGLE_MAPS" | "LIVE_OSRM" | "HAVERSINE_ESTIMATE" | "NOT_APPLICABLE";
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
  relativeHumidityPct?: number | null;
  dampnessRisk?: "Low" | "Moderate" | "High";
  dampnessReason?: string;
  nearbyMetroCount: number;
  nearbyRailwayCount?: number;
  nearbyBusCount?: number;
  nearestMetroName: string | null;
  nearestMetroKm: number | null;
  nearbyHospitalCount: number;
  nearbySchoolCount: number;
  nearbyCoachingCount?: number;
  nearbyCollegeCount?: number;
  nearbySupermarketCount: number;
  nearbyMallCount: number;
  nearbyShoppingCenterCount?: number;
  nearbyMarketCount: number;
  nearbyPharmacyCount: number;
  nearbyParkCount: number;
  nearbyPoliceCount?: number;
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
    recordType?: string;
    deductionReason?: string;
    verificationTier?: string;
    electricalIssue?: boolean;
    plumbingIssue?: boolean;
  }>;
}

export interface TrueMonthlyCost {
  advertisedRent: number;
  rentStatus: CostLineStatus;
  hiddenMaintenance: number;
  maintenanceStatus: "included" | "explicit" | "estimated_hidden" | "not_provided";
  estimatedExtraMaintenanceHint: number;
  amortizedBrokerage: number;
  brokerageStatus: CostLineStatus;
  peakCommuteMonthly: number;
  commuteStatus: CostLineStatus;
  waterTankerMonthlyAvg: number;
  tankerStatus: CostLineStatus;
  depositAmount: number;
  depositStatus: CostLineStatus;
  depositOpportunityCost: number;
  verifiedMonthlyCommit: number;
  totalTrueMonthly: number;
  hiddenInflationPct: number;
  areaSqFt: number | null;
  rentPerSqFt: number | null;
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
  overrideLat?: number;
  overrideLng?: number;
}

export interface AuditReport {
  id: string;
  auditedAt: string;
  city: CityName;
  portalSource: PortalSource;
  originalUrl?: string;
  propertyTitle: string;
  locality: string;
  locationConfidence: LocationConfidence;
  locationResolved?: boolean;
  bhkLabel: string;
  areaSqFt: number | null;
  imageUrls?: string[];
  propertyPoint: GeoPoint;
  workplacePoint: GeoPoint | null;
  truthScore: number;
  riskTier: RiskTier;
  subScores: {
    commuteHonesty: number | null;
    environmentalSafety: number;
    priceTransparency: number | null;
    societyHealth: number | null;
  };
  scoreCompleteness: {
    verifiedDimensions: number;
    totalDimensions: number;
    unratedDimensions: string[];
  };
  commute: CommuteReality;
  telemetry: TelemetrySnapshot;
  flags: ForensicFlag[];
  societyHistory: SocietyHazardRecord | null;
  nearbyAreaHazards?: {
    areaName: string;
    trackedBuildings: number;
    moldReportCount: number;
    avgTankerMonths: number;
    avgDepositReturnPct: number;
    topWarnings: string[];
  } | null;
  localityAdvisory: {
    areaName: string;
    note: string;
    depositNormMonths: number;
  } | null;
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
