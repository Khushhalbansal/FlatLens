import type { NearbyPOI, POICategory } from "./types";

export interface RawPoiInput {
  name: string;
  rawCategoryHint?: string;
  sourceCategory?: POICategory;
  osmKey?: string;
  osmValue?: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  googleMapsUrl?: string;
  source?: "live" | "regional_anchor";
  idPrefix?: string;
}

const GENERIC_PLACEHOLDER_NAMES = new Set([
  "school",
  "high school",
  "mall",
  "shopping mall",
  "shopping center",
  "shopping centre",
  "stop",
  "bus stop",
  "station",
  "railway station",
  "metro station",
  "hospital",
  "clinic",
  "pharmacy",
  "supermarket",
  "market",
  "park",
  "garden",
  "police",
  "police station",
  "unknown",
]);

const KNOWN_MAJOR_MALLS_RE =
  /\b(?:maxus\s*mall|thakur\s*mall|growel'?s?\s*101|inorbit|infiniti|oberoi\s*mall|viviana|korum|r\s*city|phoenix\s*market\s*city|palladium|high\s*street\s*phoenix|jio\s*world|nexus|seawoods\s*grand\s*central|orion\s*mall|mantri\s*square|garuda\s*mall|ub\s*city|forum\s*mall|vega\s*city|lulu\s*mall|ambience\s*mall|select\s*city\s*walk|dlf\s*(?:promenade|emporio|cyber\s*hub|mall\s*of\s*india)|sarath\s*city|gvk\s*one|amanora|seasons\s*mall|pavillion\s*mall|westend\s*mall|elpro\s*city\s*square|magneto|raghuleela|centurion\s*mall|rasaz\s*mall|xperia)\b/i;

const SUPERMARKET_CHAIN_RE =
  /\b(?:d[\s-]*mart|dmart|reliance\s*(?:smart|fresh|signature|mart|bazar|retail)?|star\s*bazaar|star\s*quik|more\s*(?:super\s*market|supermarket|megastore)|spencer'?s|nature'?s\s*basket|lulu\s*(?:hypermarket|daily)|ratnadeep|vijetha|big\s*bazaar|vishal\s*mega\s*mart|jiomart|heritage\s*fresh|sahakari\s*bhandar|apna\s*bazar|patel\s*r\s*mart|metro\s*cash\s*&?\s*carry|spar\s*hypermarket)\b/i;

const COACHING_RE =
  /\b(?:classes|coaching|tuition|tutorials?|study\s*circle|spoken\s*english|computer\s*(?:education|institute|center|centre|classes)|animation|abacus|vedic\s*math|iit|jee|neet|upsc|mpsc|cet|ielts|toefl|ca\s+classes|career\s*point|allen|aakash|fiitjee|resonance|pw\s*vidyapeeth|vidyalankar|mahesh\s*tutorials|nayak'?s\s*tutorials|chate\s*classes|sinhal\s*classes|lakshya\s*(?:academy|classes)|bright\s*academy)\b/i;

const SCHOOL_RE =
  /\b(?:high\s*school|highschool|secondary\s*school|higher\s*secondary|senior\s*secondary|primary\s*school|pre[\s-]*primary|pre[\s-]*school|preschool|play\s*group|play\s*school|nursery|kindergarten|montessori|convent|vidyalaya|vidyamandir|dnyan\s*mandir|balmandir|public\s*school|international\s*school|english\s*school|grammar\s*school|global\s*school|central\s*school|kendriya|navodaya|kidzee|eurokids|bachpan|podar\s*jumbo|kangaroo\s*kids|our\s*lady\s*of\s*nazareth|don\s*bosco|st\.?\s*xavier|holy\s*cross|st\.?\s*anne|st\.?\s*anthony|queen\s*mary|rbk\s*school|seven\s*square)\b/i;

const NURSERY_RE =
  /\b(?:nursery|play\s*group|play\s*school|preschool|pre[\s-]*school|pre[\s-]*primary|kindergarten|\bkg\b|montessori|kidzee|eurokids|bachpan|kangaroo\s*kids|podar\s*jumbo|balwadi)\b/i;

const HIGH_SCHOOL_RE =
  /\b(?:high\s*school|highschool|secondary|higher\s*secondary|senior\s*secondary|convent|vidyalaya|public\s*school|international\s*school|english\s*school|grammar\s*school|global\s*school|our\s*lady\s*of\s*nazareth)\b/i;

const COLLEGE_ONLY_RE =
  /\b(?:degree\s*college|engineering\s*college|medical\s*college|dental\s*college|law\s*college|pharmacy\s*college|(?:college|institute)\s+of\s+(?:engineering|architecture|pharmacy|education|science|commerce|arts|management(?:\s*studies)?|law|technology)|distance\s*education|polytechnic|university|iit\b|nit\b)\b/i;

const HOBBY_ACADEMY_RE =
  /\b(?:dance|dances|music|singing|guitar|piano|karate|martial\s*arts|taekwondo|yoga|zumba|fitness|gym|swimming|skating|driving\s*school|cricket\s*academy|football\s*academy|sports\s*academy|beauty\s*academy|makeup\s*academy)\b/i;

const NON_TRANSIT_TRAP_RE =
  /\b(?:travels|tourism|car\s*rental|holidays|tours?\s*&?\s*travels|cab\s*service|taxi\s*service|packers|logistics|cargo)\b/i;

const FAKE_MALL_TRAP_RE =
  /\b(?:fashion\s*mall|saree|garments?|textiles?|cloth(?:ing)?|tailor|furniture|mobile|electronics|jewel(?:lers|ers)?|opticals|footwear|salon|spa|hotel|restaurant|bakery|hardware|motors|automobiles|eicher|truck|traders|enterprises|showroom|baby\s*shop|kirana|tiffins?|co[\s-]*op\s*(?:prem|housing)?\s*soc|chsl|apartments?|residency)\b/i;

export function cleanIndianPoiName(raw: string, categoryHint?: string): string {
  let name = raw.replace(/\s+/g, " ").trim();
  // ArcGIS expands "St." into "Street" on school/church names ("Street Xavier's High School" -> "St. Xavier's High School")
  if (
    /^Street\s+[A-Z]/i.test(name) &&
    /(?:school|college|convent|church|academy|xavier|anne|anthony|paul|mary|joseph|francis|thomas|john|peter)/i.test(
      name
    )
  ) {
    name = name.replace(/^Street\s+/i, "St. ");
  }
  // Remove trailing ", India" or pincode artifacts if leaked from Match_addr
  name = name.replace(/,\s*(?:Maharashtra|Karnataka|Telangana|Delhi|Haryana|India|\d{6})\b.*$/i, "").trim();
  if (categoryHint === "railway" && !/\b(?:railway|station|junction|jn|terminus|halt)\b/i.test(name)) {
    name = `${name} Railway Station`;
  } else if (categoryHint === "metro" && !/\b(?:metro|station|monorail)\b/i.test(name)) {
    name = `${name} Metro Station`;
  }
  // Capitalize clean Title Case for lowercase OSM names like "our lady of nazareth school"
  if (name === name.toLowerCase()) {
    name = name.replace(/\b([a-z])/g, (_, ch: string) => ch.toUpperCase());
  }
  return name;
}

export function classifyIndianPoi(rawInput: RawPoiInput): NearbyPOI | null {
  const rawName = (rawInput.name || "").replace(/\s+/g, " ").trim();
  if (!rawName || rawName.length < 2) return null;

  const lower = rawName.toLowerCase();
  if (GENERIC_PLACEHOLDER_NAMES.has(lower)) return null;
  if (/\bward\s*\d+\b/i.test(rawName)) return null;
  if (NON_TRANSIT_TRAP_RE.test(rawName)) return null;

  const hint = (rawInput.rawCategoryHint || "").toLowerCase();
  const osmTag = `${rawInput.osmKey || ""}=${rawInput.osmValue || ""}`.toLowerCase();
  const src = rawInput.sourceCategory;

  let category: POICategory | null = null;
  let subType: string | undefined;

  // 1. Police / Civic Safety
  if (
    hint.includes("police") ||
    osmTag === "amenity=police" ||
    src === "police" ||
    /\bpolice\s*(?:station|chowki|chowky|post)\b/i.test(rawName)
  ) {
    category = "police";
    subType = /\bchowk[iy]\b/i.test(rawName) ? "Police Chowki" : "Police Station";
  }

  // 2. Transit: Railway vs Metro vs Bus
  else if (
    hint.includes("metro") ||
    hint.includes("subway") ||
    osmTag.includes("subway") ||
    osmTag.includes("light_rail") ||
    /\b(?:metro\s*station|monorail|namma\s*metro)\b/i.test(rawName) ||
    (src === "metro" && /\bmetro\b/i.test(rawName))
  ) {
    category = "metro";
    subType = /\bmonorail\b/i.test(rawName) ? "Monorail Station" : "Metro Station";
  } else if (
    hint.includes("train") ||
    hint.includes("rail") ||
    osmTag === "railway=station" ||
    osmTag === "railway=halt" ||
    /\brailway\s*station\b/i.test(rawName) ||
    (src === "railway" && !/\bmetro\b/i.test(rawName))
  ) {
    // Drop bus-stop duplicates like "Bhayandar Railway Station (E)" if tagged bus_stop? No, keep bus stops as bus!
    if (osmTag === "highway=bus_stop" || hint.includes("bus")) {
      category = "bus";
      subType = "Bus Stop";
    } else {
      category = "railway";
      subType = "Railway Station";
    }
  } else if (
    hint.includes("bus") ||
    osmTag === "highway=bus_stop" ||
    osmTag === "amenity=bus_station" ||
    src === "bus"
  ) {
    category = "bus";
    subType = hint.includes("station") || /\bdepot|stand|terminus\b/i.test(rawName) ? "Bus Stand / Depot" : "Bus Stop";
  }

  // 3. Education: Coaching/Tuition vs Nursery/K-12 School vs Degree College
  else if (
    hint.includes("school") ||
    hint.includes("college") ||
    hint.includes("university") ||
    osmTag === "amenity=school" ||
    osmTag === "amenity=kindergarten" ||
    osmTag === "amenity=college" ||
    osmTag === "amenity=prep_school" ||
    osmTag === "building=school" ||
    src === "school" ||
    src === "coaching" ||
    src === "college"
  ) {
    if (HOBBY_ACADEMY_RE.test(rawName)) {
      return null;
    }

    const hasHighSchoolAndJr =
      /\b(?:high\s*school|highschool|secondary|vidyalaya|convent|public\s*school)\b/i.test(rawName) &&
      /\b(?:jr\.?|junior)\s*college\b/i.test(rawName);

    if (!hasHighSchoolAndJr && COLLEGE_ONLY_RE.test(rawName)) {
      category = "college";
      subType = "College / University";
    } else if (COACHING_RE.test(rawName) && !SCHOOL_RE.test(rawName)) {
      category = "coaching";
      subType = /\b(?:tutorial|tuition|classes|coaching)\b/i.test(rawName)
        ? "Coaching / Tuition"
        : "Academy / Institute";
    } else if (
      (/\b(?:academy|institute)\b/i.test(rawName) || hint.includes("training")) &&
      !SCHOOL_RE.test(rawName) &&
      !COLLEGE_ONLY_RE.test(rawName) &&
      osmTag !== "amenity=school" &&
      osmTag !== "building=school"
    ) {
      category = "coaching";
      subType = "Academy / Coaching";
    } else if (!hasHighSchoolAndJr && hint.includes("college") && !SCHOOL_RE.test(rawName)) {
      category = "college";
      subType = "College / University";
    } else {
      // Real K-12 / Nursery School (including High School & Jr. College)
      if (/\b(?:ground|road|rd|street|st)\b$/i.test(rawName) && !SCHOOL_RE.test(rawName)) {
        return null;
      }
      category = "school";
      if (NURSERY_RE.test(rawName)) {
        subType = "Nursery / Pre-Primary";
      } else if (hasHighSchoolAndJr) {
        subType = "High School & Jr. College";
      } else if (HIGH_SCHOOL_RE.test(rawName)) {
        subType = "High School (K-10 / K-12)";
      } else {
        subType = "Primary / K-10 School";
      }
    }
  }

  // 4. Shopping: Chain Supermarkets vs Verified Malls vs Other Shopping Centers vs Local Markets
  else if (
    SUPERMARKET_CHAIN_RE.test(rawName) ||
    hint.includes("supermarket") ||
    hint.includes("department store") ||
    hint.includes("grocery") ||
    osmTag === "shop=supermarket" ||
    osmTag === "shop=department_store" ||
    src === "supermarket"
  ) {
    if (SUPERMARKET_CHAIN_RE.test(rawName)) {
      category = "supermarket";
      subType = "DMart / Chain Supermarket";
    } else if (
      /\b(?:market|mandi|bazaar|bazar|sabzi|vegetable)\b/i.test(rawName) &&
      !/\bsuper\s*market|supermarket|hypermarket|mart\b/i.test(rawName)
    ) {
      category = "market";
      subType = "Local Market / Mandi";
    } else if (
      /\b(?:super\s*market|supermarket|hypermarket|mart|department\s*stores?|stores?)\b/i.test(rawName) &&
      !/\b(?:kirana|general\s*store|provision|masala\s*mill|tiffins?|restaurant|dhaba|cafe|bakery|sweets?|caterers|motors|jewellers|traders|trading|enterprises)\b/i.test(
        rawName
      )
    ) {
      category = "supermarket";
      subType = "Supermarket";
    } else {
      // Drop tiny unverified kirana / general stores so DMart & real supermarkets stand out
      return null;
    }
  } else if (
    hint.includes("shopping center") ||
    hint.includes("shopping_mall") ||
    osmTag === "shop=mall" ||
    src === "mall" ||
    src === "shopping_center"
  ) {
    // Reject street names masquerading as shopping centers
    if (
      /\b(?:road|rd|marg|street|st|lane|highway|expressway|peripheral|flyover)\b/i.test(rawName) &&
      !/\b(?:market|bazaar|bazar|mandi|supermarket|mart|plaza|mall|galleria|shopping\s*cent(?:er|re)|complex)\b/i.test(
        rawName
      )
    ) {
      return null;
    }
    if (SUPERMARKET_CHAIN_RE.test(rawName)) {
      category = "supermarket";
      subType = "DMart / Chain Supermarket";
    } else if (
      (KNOWN_MAJOR_MALLS_RE.test(rawName) ||
        (/\bmall\b|\bgalleria\b|\bmarket\s*city\b|\bcity\s*cent(?:er|re)\b/i.test(rawName) &&
          !FAKE_MALL_TRAP_RE.test(rawName)) ||
        (osmTag === "shop=mall" && !FAKE_MALL_TRAP_RE.test(rawName) && !/\b(?:shopping\s*cent(?:er|re)|complex)\b/i.test(rawName)))
    ) {
      category = "mall";
      subType = "Shopping Mall";
    } else if (
      /\b(?:shopping\s*cent(?:er|re)|shopping\s*complex|commercial\s*complex|arcade|plaza|complex|market|bazaar|bazar)\b/i.test(
        rawName
      ) &&
      !/\b(?:co[\s-]*op|prem\s*soc|chsl|housing\s*soc|apartments?|tailor|salon|spa|jewellers|motors|eicher|truck|furniture)\b/i.test(
        rawName
      )
    ) {
      category = "shopping_center";
      subType = "Shopping Center / Complex";
    } else {
      // Drop random buildings (e.g. "Benchmark", "Digital Snehaanjali", "Prem Fashion Mall")
      return null;
    }
  } else if (
    hint.includes("market") ||
    osmTag === "amenity=marketplace" ||
    src === "market"
  ) {
    if (
      /\b(?:road|rd|marg|street|st|lane|highway|expressway|peripheral|flyover)\b/i.test(rawName) &&
      !/\b(?:market|bazaar|bazar|mandi)\b/i.test(rawName)
    ) {
      return null;
    }
    category = "market";
    subType = "Local Market / Mandi";
  }

  // 5. Healthcare & Parks
  else if (hint.includes("hospital") || hint.includes("clinic") || osmTag === "amenity=hospital" || osmTag === "amenity=clinic" || src === "hospital") {
    category = "hospital";
    subType = /\bclinic|polyclinic|dispensary|dental|eye\b/i.test(rawName) ? "Clinic / Care Centre" : "Hospital";
  } else if (hint.includes("pharmacy") || hint.includes("drugstore") || osmTag === "amenity=pharmacy" || src === "pharmacy") {
    category = "pharmacy";
    subType = "Pharmacy / Chemist";
  } else if (hint.includes("park") || hint.includes("garden") || osmTag.startsWith("leisure=") || src === "park") {
    if (/\b(?:beach|nursery|farm\s*house)\b/i.test(rawName)) return null;
    const hasParkKeyword =
      /\b(?:park|garden|udyan|ground|maidan|lawn|botanical|bagh|bag|van|lake|talao|talav|jogging|playground|recreation|greens|bio|eco|complex|chowpatty|parkview)\b/i.test(
        rawName
      );
    if (!hasParkKeyword) return null;
    category = "park";
    subType = /\bplayground|ground|maidan\b/i.test(rawName) ? "Ground / Playground" : "Park / Garden";
  }

  if (!category) return null;

  const cleanedName = cleanIndianPoiName(rawName, category);
  const idBase = rawInput.idPrefix || "poi";
  const slugId = cleanedName.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12);

  return {
    id: `${idBase}-${category}-${slugId}-${Math.round(rawInput.lat * 10000)}`,
    name: cleanedName,
    category,
    subType,
    distanceMeters: Math.max(10, Math.round(rawInput.distanceMeters)),
    walkMinutes: Math.max(1, Math.round(((rawInput.distanceMeters / 1000) / 4.5) * 60)),
    autoMinutes: Math.max(2, Math.round(((rawInput.distanceMeters / 1000) / 18) * 60) + 1),
    lat: rawInput.lat,
    lng: rawInput.lng,
    googleMapsUrl:
      rawInput.googleMapsUrl ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanedName)}%20${rawInput.lat.toFixed(5)},${rawInput.lng.toFixed(5)}`,
    source: rawInput.source || "live",
  };
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function deduplicatePois(pois: NearbyPOI[]): NearbyPOI[] {
  const seenKeys = new Set<string>();
  const kept: NearbyPOI[] = [];

  for (const p of [...pois].sort((a, b) => a.distanceMeters - b.distanceMeters)) {
    const normName = p.name
      .toLowerCase()
      .replace(/\b(railway|station|metro|junction|jn|west|east|north|south|halt|co\s*op|prem|soc|ltd|high\s*school|school|jr|junior|college|super\s*market|supermarket|shopping\s*cent(?:er|re))\b/g, "")
      .replace(/[^a-z0-9]/g, "");

    const key = `${p.category}:${normName || p.name.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
    if (seenKeys.has(key)) continue;

    // Skip duplicate pin in same category within 140m (e.g. "Mira Road" vs "Mire Road" or duplicate gate pins)
    const tooCloseSameCat = kept.some(
      (k) => k.category === p.category && haversineMeters(k.lat, k.lng, p.lat, p.lng) < 140
    );
    if (tooCloseSameCat) continue;

    // Also avoid keeping a bare "DMart" inside shopping_center if already kept in supermarket within 200m
    const crossDupSupermarket =
      p.category === "shopping_center" &&
      kept.some(
        (k) => k.category === "supermarket" && haversineMeters(k.lat, k.lng, p.lat, p.lng) < 180
      );
    if (crossDupSupermarket) continue;

    seenKeys.add(key);
    kept.push(p);
  }

  return kept;
}
