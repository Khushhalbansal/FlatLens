/**
 * Automated Production Accuracy & Anti-Hallucination Regression Suite for FlatLens.
 * Usage: node tests/accuracy-regression.mjs [baseUrl]
 */
const BASE_URL = process.argv[2] || "https://flatlens-one.vercel.app";

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

async function audit(payload) {
  const r = await fetch(`${BASE_URL}/api/audit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await r.json();
  return { status: r.status, report: json.report };
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

(async () => {
  console.log(`Running FlatLens accuracy regression checks against ${BASE_URL}...`);

  // 1. Minimal query with NO rent / NO deposit / NO workplace must NOT invent fake ₹!
  const t1 = await audit({ listingInput: "Kharadi, Pune", workplace: "", city: "Pune" });
  assert(t1.status === 200 && t1.report, "T1 HTTP 200");
  assert(t1.report.monthlyCost.rentStatus === "NOT_PROVIDED", `T1 rentStatus expected NOT_PROVIDED got ${t1.report.monthlyCost.rentStatus}`);
  assert(t1.report.monthlyCost.advertisedRent === 0, `T1 fake rent detected: ${t1.report.monthlyCost.advertisedRent}`);
  assert(t1.report.monthlyCost.peakCommuteMonthly === 0, `T1 fake commute cost without workplace: ${t1.report.monthlyCost.peakCommuteMonthly}`);
  assert(t1.report.monthlyCost.waterTankerMonthlyAvg === 0, `T1 fake tanker fee without society logs: ${t1.report.monthlyCost.waterTankerMonthlyAvg}`);
  assert(t1.report.societyHistory === null, "T1 unlisted query must not blame unrelated society");
  assert(t1.report.telemetry.pois.length >= 4, `T1 insufficient nearby POIs: ${t1.report.telemetry.pois.length}`);
  console.log("PASS T1 (Zero-Fake-Defaults & Unrated Guard):", t1.report.propertyPoint, "POIs=", t1.report.telemetry.pois.length);

  // 2. MagicBricks Bhayandar West 60 Feet Road URL -> exact West side (NOT Bhayandar East Golden Nest) + ₹37k + ₹3k maint + ₹1.5L dep
  const mbUrl =
    "https://www.magicbricks.com/propertyDetails/2-BHK-950-Sq-ft-Multistorey-Apartment-FOR-Rent-Bhayandar-West-in-Mumbai&id=4d423837343337323639";
  const t2 = await audit({ listingInput: mbUrl, workplace: "", city: "Mumbai" });
  assert(t2.status === 200 && t2.report, "T2 HTTP 200");
  const dist60ft = haversineKm(t2.report.propertyPoint.lat, t2.report.propertyPoint.lng, 19.3001, 72.8524);
  assert(dist60ft <= 1.2, `T2 MagicBricks drifted ${dist60ft.toFixed(2)}km from 60 Feet Road Bhayandar West (${t2.report.locality})`);
  assert(t2.report.monthlyCost.advertisedRent === 37000, `T2 expected rent 37000 got ${t2.report.monthlyCost.advertisedRent}`);
  assert(t2.report.monthlyCost.hiddenMaintenance === 3000, `T2 expected maint 3000 got ${t2.report.monthlyCost.hiddenMaintenance}`);
  assert(t2.report.monthlyCost.depositAmount === 150000, `T2 expected deposit 150000 got ${t2.report.monthlyCost.depositAmount}`);
  assert(t2.report.areaSqFt === 950, `T2 expected 950 sqft got ${t2.report.areaSqFt}`);
  console.log("PASS T2 (MagicBricks 60 Feet Road & Exact Pricing):", dist60ft.toFixed(2) + "km", t2.report.locality);

  // 3. NoBroker Jai Mahaganapati Tower URL -> exact 19.2988, 72.8467 + maintenance included (₹0) + deposit ₹1,00,000
  const nbUrl =
    "https://www.nobroker.in/property/1-bhk-apartment-for-rent-in-jai-mahaganapati-tower-mumbai-for-rs-21000/8aa991cd9e489857019e48dcda1f16aa/detail?nbFr=list-rent&prop_card_pos=2";
  const t3 = await audit({ listingInput: nbUrl, workplace: "", city: "Mumbai" });
  assert(t3.status === 200 && t3.report, "T3 HTTP 200");
  const distNb = haversineKm(t3.report.propertyPoint.lat, t3.report.propertyPoint.lng, 19.2988, 72.8467);
  assert(distNb <= 0.15, `T3 NoBroker pin offset ${distNb.toFixed(2)}km`);
  assert(t3.report.locationConfidence === "EXACT_BUILDING_GPS", `T3 expected EXACT_BUILDING_GPS got ${t3.report.locationConfidence}`);
  assert(t3.report.monthlyCost.maintenanceStatus === "included", `T3 expected included maint got ${t3.report.monthlyCost.maintenanceStatus}`);
  assert(t3.report.monthlyCost.hiddenMaintenance === 0, `T3 expected 0 extra maint got ${t3.report.monthlyCost.hiddenMaintenance}`);
  assert(t3.report.monthlyCost.depositAmount === 100000, `T3 expected 100000 dep got ${t3.report.monthlyCost.depositAmount}`);
  console.log("PASS T3 (NoBroker Building GPS & Maint Included):", t3.report.propertyPoint, "confidence=", t3.report.locationConfidence);

  // 4. Interactive Pin Snap / Override works cleanly
  const t4 = await audit({
    listingInput: "Bhayandar West Flat",
    workplace: "Andheri East",
    city: "Mumbai",
    advertisedRent: 28000,
    overrideLat: 19.3005,
    overrideLng: 72.8495,
  });
  assert(t4.status === 200 && t4.report, "T4 HTTP 200");
  assert(t4.report.locationConfidence === "EXACT_BUILDING_GPS", "T4 override confidence");
  assert(t4.report.commute.hasWorkplace === true && t4.report.commute.peakMinutes > 10, "T4 workplace commute computed");
  assert(t4.report.monthlyCost.peakCommuteMonthly > 0, "T4 commute monthly cost added when workplace entered");
  console.log("PASS T4 (Pin Override & Real Commute):", t4.report.propertyPoint, "commute=", t4.report.commute.peakMinutes + "m");

  console.log("\nALL REGRESSION CHECKS PASSED!");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
