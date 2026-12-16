import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { parseListingInput, parseBulkLines, splitCsvRow } = require("../.tmp-tests/url-parser.js");
const { scanLeaseAgreement } = require("../.tmp-tests/lease-scanner.js");
const { moderateTenantNote } = require("../.tmp-tests/moderation.js");
const { analyzeBrokerClickbaitAndCosts } = require("../.tmp-tests/forensics.js");
const { detectImageMagicBytes, stripImageMetadata } = require("../.tmp-tests/image-metadata.js");
const { checkRateLimit } = require("../.tmp-tests/rate-limit.js");

test("price parser keeps label-before-number order accurate", async () => {
  const p1 = await parseListingInput({
    listingInput: "rent 32000 deposit 200000 maintenance 3500 Koramangala",
    workplace: "",
    city: "Bengaluru",
  });
  assert.equal(p1.advertisedRent, 32000);
  assert.equal(p1.deposit, 200000);
  assert.equal(p1.maintenance, 3500);

  const p2 = await parseListingInput({
    listingInput: "2BHK Whitefield 42k + 6.2k maint 2.5L dep",
    workplace: "",
    city: "Bengaluru",
  });
  assert.equal(p2.advertisedRent, 42000);
  assert.equal(p2.maintenance, 6200);
  assert.equal(p2.deposit, 250000);

  const p3 = await parseListingInput({
    listingInput: "1BHK Bhayandar West rent 21000 maintenance included deposit 1L",
    workplace: "",
    city: "Mumbai",
  });
  assert.equal(p3.advertisedRent, 21000);
  assert.equal(p3.maintenanceIncluded, true);
  assert.equal(p3.maintenance, 0);
  assert.equal(p3.deposit, 100000);

  // Never confuse 99acres per-sqft rate ("₹14,350 per sq ft") with monthly rent ("demanding 53,000")
  const p4 = await parseListingInput({
    listingInput: "Casa Gopalan Whitefield",
    listingText:
      "At ₹14,350 per sq ft for flats. We are demanding 53,000 for this unmatched 2 BHK flat. ₹2L deposit.",
    workplace: "",
    city: "Bengaluru",
  });
  assert.equal(p4.advertisedRent, 53000);
  assert.equal(p4.deposit, 200000);
});

test("CSV parser handles quoted commas and caps bulk rows at 12", () => {
  const cols = splitCsvRow('"Prestige Shantiniketan, Whitefield",42000,6200,250000');
  assert.deepEqual(cols, ["Prestige Shantiniketan, Whitefield", "42000", "6200", "250000"]);

  const header = "listing,rent,maint,deposit\n";
  const rows = Array.from({ length: 15 }, (_, i) => `"Flat ${i + 1}, Indiranagar",30000,2000,100000`).join("\n");
  const parsed = parseBulkLines(header + rows, "Bengaluru", "Bagmane");
  assert.equal(parsed.length, 12);
  assert.equal(parsed[0].listingInput, "Flat 1, Indiranagar");
  assert.equal(parsed[0].advertisedRent, 30000);
  assert.equal(parsed[0].maintenance, 2000);
});

test("lease scanner respects negation and scales exposure to rent", () => {
  const fair = scanLeaseAgreement(
    "This residential lease includes normal wear and tear clauses. No painting deduction applies upon vacating after key handover inspection. Landlord PAN is attached for HRA compliance."
  );
  assert.equal(fair.traps.length, 0);
  assert.equal(fair.verdict, "FAIR AGREEMENT");

  const pred = scanLeaseAgreement(
    "One month rent shall be automatically deducted for painting. Deposit refunded within 45 days.",
    50000
  );
  assert.ok(pred.traps.some((t) => t.id === "painting-deduction" && t.estimatedFinancialRiskInr === 50000));
});

test("moderation catches dashed phone & defamation without false positives", () => {
  const m1 = moderateTenantNote("Call broker 9876-543-210 about seepage in tower 2.");
  assert.equal(m1.allowed, true);
  assert.ok(!m1.sanitizedText.includes("9876-543-210"));
  assert.ok(m1.redactedItems.includes("phone number"));

  const m2 = moderateTenantNote("Owner refused to return deposit after painting inspection.");
  assert.equal(m2.allowed, true);
  assert.match(m2.sanitizedText, /Owner refused/i);

  const m3 = moderateTenantNote("Found a pest rat that could kill plants on balcony garden.");
  assert.equal(m3.allowed, true);

  const m4 = moderateTenantNote("owner ramesh kumar is a cheat and thief in this building.");
  assert.equal(m4.allowed, true);
  assert.ok(!m4.sanitizedText.toLowerCase().includes("ramesh"));
});

test("forensics returns INSUFFICIENT DATA on unresolved location & catches defence QR scam", async () => {
  const garbageParsed = await parseListingInput({
    listingInput: "asdfqwer zzzz",
    workplace: "",
    city: "Bengaluru",
  });
  const unverified = analyzeBrokerClickbaitAndCosts(
    garbageParsed,
    {
      hasWorkplace: false,
      claimedMinutes: null,
      claimedText: "Not stated",
      offPeakMinutes: 0,
      peakMinutes: 0,
      walkingToTransitMinutes: 0,
      distanceKm: 0,
      slowdownMultiplier: null,
      routeSummary: "",
      chokepointWarning: "",
      routeCoordinates: [],
      sourceMode: "NOT_APPLICABLE",
    },
    {
      aqi: null,
      aqiCategory: "Unavailable",
      pm25: null,
      pm10: null,
      elevationMeters: null,
      surroundingMinElevation: null,
      elevationDeltaMeters: null,
      floodRisk: "Moderate",
      floodReason: "",
      nearbyMetroCount: 0,
      nearestMetroName: null,
      nearestMetroKm: null,
      nearbyHospitalCount: 0,
      nearbySchoolCount: 0,
      nearbySupermarketCount: 0,
      nearbyMallCount: 0,
      nearbyMarketCount: 0,
      nearbyPharmacyCount: 0,
      nearbyParkCount: 0,
      nearbyAreas: [],
      pois: [],
      sourceMode: "FALLBACK_ESTIMATE",
    },
    null,
    false
  );
  assert.equal(unverified.riskTier, "INSUFFICIENT DATA");
  assert.equal(unverified.truthScore, 0);

  const scamParsed = await parseListingInput({
    listingInput: "Whitefield 2BHK Defence officer urgent transfer pay QR code first via GPay",
    workplace: "",
    city: "Bengaluru",
  });
  const scamRes = analyzeBrokerClickbaitAndCosts(
    scamParsed,
    {
      hasWorkplace: false,
      claimedMinutes: null,
      claimedText: "Not stated",
      offPeakMinutes: 0,
      peakMinutes: 0,
      walkingToTransitMinutes: 0,
      distanceKm: 0,
      slowdownMultiplier: null,
      routeSummary: "",
      chokepointWarning: "",
      routeCoordinates: [],
      sourceMode: "NOT_APPLICABLE",
    },
    {
      aqi: 70,
      aqiCategory: "Moderate",
      pm25: 20,
      pm10: 35,
      elevationMeters: 900,
      surroundingMinElevation: 895,
      elevationDeltaMeters: 5,
      floodRisk: "Low",
      floodReason: "Elevated",
      nearbyMetroCount: 2,
      nearestMetroName: "Whitefield",
      nearestMetroKm: 1.5,
      nearbyHospitalCount: 2,
      nearbySchoolCount: 2,
      nearbySupermarketCount: 2,
      nearbyMallCount: 2,
      nearbyMarketCount: 2,
      nearbyPharmacyCount: 2,
      nearbyParkCount: 2,
      nearbyAreas: [],
      pois: [],
      sourceMode: "LIVE_OPEN_METEO_OSM",
    },
    null,
    true
  );
  assert.equal(scamRes.riskTier, "HIGH RISK");
  assert.ok(scamRes.truthScore <= 42);
});

test("image magic bytes & JPEG EXIF metadata stripping", () => {
  const fakeHtml = new TextEncoder().encode("<html>not an image</html>");
  assert.equal(detectImageMagicBytes(fakeHtml), null);

  // Build synthetic JPEG: SOI + APP1 (EXIF payload) + SOS (pixel stream)
  const jpegWithExif = new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // APP1 Exif
    0xff, 0xda, 0x00, 0x04, 0x11, 0x22, 0xff, 0xd9, // SOS + EOI
  ]);
  assert.equal(detectImageMagicBytes(jpegWithExif), "jpeg");
  const stripped = stripImageMetadata(jpegWithExif, "jpeg");
  assert.equal(stripped[0], 0xff);
  assert.equal(stripped[1], 0xd8);
  assert.equal(stripped[2], 0xff);
  assert.equal(stripped[3], 0xda);
  assert.ok(!new TextDecoder().decode(stripped).includes("Exif"));
});

test("rate limiter enforces sliding window limit", () => {
  const key = `test-rl-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  const blocked = checkRateLimit(key, 2, 10_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
});
