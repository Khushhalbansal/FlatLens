import type { AuditInput, CityName, PortalSource } from "./types";

const ALLOWED_PORTAL_HOSTS = new Set([
  "www.99acres.com",
  "99acres.com",
  "www.magicbricks.com",
  "magicbricks.com",
  "www.nobroker.in",
  "nobroker.in",
  "housing.com",
  "www.housing.com",
  "www.squareyards.com",
  "squareyards.com",
  "www.commonfloor.com",
  "commonfloor.com",
  "www.google.com",
  "google.com",
  "maps.google.com",
  "maps.app.goo.gl",
]);

const CITY_HINTS: Array<{ city: CityName; patterns: RegExp }> = [
  {
    city: "Bengaluru",
    patterns:
      /\b(bengaluru|bangalore|whitefield|indiranagar|koramangala|hsr|bellandur|marathahalli|electronic city|sarjapur|hebbal|yelahanka|jayanagar|jp nagar|hoodi|btm|mahadevapura|varthur|panathur|kadugodi|kr puram|yeshwanthpur|rajajinagar|malleswaram|banashankari)\b/i,
  },
  {
    city: "Mumbai",
    patterns:
      /\b(mumbai|bhayandar|bhayander|mira road|mira-bhayandar|vasai|virar|nalasopara|dahisar|borivali|kandivali|malad|goregaon|jogeshwari|andheri|vile parle|santacruz|khar|bandra|dadar|lower parel|worli|powai|thane|kalyan|dombivli|navi mumbai|vashi|nerul|kharghar|panvel|airoli|ghansoli|chembur|kurla|bkc|vikhroli|ghatkopar|mulund|bhandup)\b/i,
  },
  {
    city: "Delhi NCR",
    patterns:
      /\b(delhi|new delhi|gurugram|gurgaon|noida|greater noida|faridabad|ghaziabad|dwarka|saket|hauz khas|vasant kunj|dlf phase|golf course road|sohna|indirapuram|rohini|pitampura|lajpat nagar|moti nagar|janakpuri|vaishali)\b/i,
  },
  {
    city: "Hyderabad",
    patterns:
      /\b(hyderabad|gachibowli|hitec|madhapur|kondapur|kokapet|jubilee hills|banjara hills|miyapur|kukatpally|manikonda|nallagandla|financial district|nanakramguda|raidurg|begumpet|secunderabad|bachupally)\b/i,
  },
  {
    city: "Pune",
    patterns:
      /\b(pune|hinjewadi|wakad|baner|balewadi|kharadi|viman nagar|koregaon park|kalyani nagar|magarpatta|hadapsar|aundh|kothrud|pimpri|chinchwad|pimple saudagar|wagholi|undri|bavdhan|yerwada)\b/i,
  },
];

export function detectPortalSource(raw: string): PortalSource {
  const lower = raw.toLowerCase();
  if (lower.includes("nobroker")) return "NoBroker";
  if (lower.includes("99acres")) return "99acres";
  if (lower.includes("magicbricks")) return "MagicBricks";
  if (lower.includes("housing.com")) return "Housing.com";
  return "Direct / WhatsApp";
}

export function inferCity(text: string, fallback: CityName): CityName {
  for (const item of CITY_HINTS) {
    if (item.patterns.test(text)) {
      return item.city;
    }
  }
  return fallback;
}

function parseIndianMoney(token: string, unit?: string): number | undefined {
  const num = Number.parseFloat(token.replace(/,/g, ""));
  if (!Number.isFinite(num) || num <= 0) return undefined;
  const u = (unit || "").toLowerCase();
  if (u.startsWith("cr")) return Math.round(num * 10_000_000);
  if (u.startsWith("l")) return Math.round(num * 100_000);
  if (u === "k") return Math.round(num * 1_000);
  return Math.round(num);
}

function extractMoneySignals(text: string): {
  rent?: number;
  maintenance?: number;
  maintenanceIncluded: boolean;
  deposit?: number;
  brokerageMonths?: number;
  claimedMetroMinutes?: number;
  bhk?: string;
  areaSqFt?: number;
} {
  const bhkMatch = text.match(/\b([1-5]\s*(?:\.\d)?\s*bhk|1\s*rk|studio)\b/i);
  const bhk = bhkMatch ? bhkMatch[1].toUpperCase().replace(/\s+/g, " ") : undefined;

  const maintenanceIncluded =
    /\b(?:maint(?:enance)?|soc(?:iety)?\s*charges?)\b[^.\n]{0,45}\b(?:included(?:\s*in\s*rent)?|incl\.?|inclusive|nil|zero|free)\b/i.test(
      text
    ) ||
    /\b(?:maint(?:enance)?|soc(?:iety)?\s*charges?)\s*(?:is|are|charges?)?\s*0\b/i.test(
      text
    ) ||
    /\b(?:included|inclusive\s*of|including|no\s*extra|zero|free)\s*(?:of\s*)?(?:maint(?:enance)?|soc(?:iety)?\s*charges?)\b/i.test(
      text
    ) ||
    /\bmaint(?:enance)?\s*[:|\-\s]+\s*(?:included|no\s*extra|nil|₹?\s*0\b)/i.test(text);

  // Track matched spans so deposit/maintenance numbers aren't double-counted as rent
  let working = text;

  let maintenance: number | undefined;
  if (maintenanceIncluded) {
    maintenance = 0;
    working = working.replace(
      /\b(?:maint(?:enance)?|soc(?:iety)?\s*charges?)\s*[:|\-\s]*(?:included|incl\.?|inclusive|nil|zero|free|₹?\s*0)?/gi,
      " "
    );
  } else {
    const postMaint = working.match(
      /\b(?:monthly\s*maint(?:enance)?|maint(?:enance)?|soc(?:iety)?\s*charges?)\b\s*[:=|\-\n\s]*(?:₹|rs\.?|inr)?\s*(\d[\d,.]*)(?![\d.])(?:\s*(k|lac|lakh|lakhs|l)\b)?(?!(?:\s*[a-z]*)*\b(?:dep(?:osit)?|security|rent)\b|\s*(?:k|lac|lakh|lakhs|l)\b\s*(?:dep(?:osit)?|security|rent|maint(?:enance)?)\b)/i
    );
    const postMaintStrict = working.match(
      /\b(?:monthly\s*maint(?:enance)?|maint(?:enance)?|soc(?:iety)?\s*charges?)\b(?:\s*[:=|\-\n]|\s+is|\s+are|\s+of)?\s*(?:₹|rs\.?|inr)?\s*(\d[\d,.]*)(?![\d.])(?:\s*(k|lac|lakh|lakhs|l)\b)?(?!\s*(?:dep(?:osit)?|security|rent)\b)/i
    );
    const preMaint = working.match(
      /(?:^|[+\s,|/(])(?:₹|rs\.?|inr)?\s*(\d[\d,.]*)(?![\d.])(?:\s*(k|lac|lakh|lakhs|l)\b)?\s*(?:\/\s*m(?:o|onth)?\s*)?(?:maint(?:enance)?|soc(?:iety)?\s*charges?)\b/i
    );
    // Reject preMaint if a different keyword like "deposit 200000" sits right before the number
    const preMaintPrefix =
      preMaint && preMaint.index !== undefined
        ? working.slice(Math.max(0, preMaint.index - 22), preMaint.index)
        : "";
    const safePreMaint =
      preMaint && !/\b(?:rent|deposit|dep|security|brokerage)\b\s*[:=-]?\s*$/i.test(preMaintPrefix)
        ? preMaint
        : null;
    const maintMatch =
      (postMaintStrict &&
      !/\b(?:dep(?:osit)?|security|rent)\b/i.test(
        working.slice(
          (postMaintStrict.index ?? 0) + postMaintStrict[0].length,
          (postMaintStrict.index ?? 0) + postMaintStrict[0].length + 14
        )
      )
        ? postMaintStrict
        : null) ||
      postMaint ||
      safePreMaint;
    if (maintMatch) {
      maintenance = parseIndianMoney(maintMatch[1], maintMatch[2]);
      working = working.replace(maintMatch[0], " ");
    }
  }

  let deposit: number | undefined;
  const postDepRaw = working.match(
    /\b(?:security\s*dep(?:osit)?|dep(?:osit)?|security)\b(?:\s*[:=|\-\n]|\s+is|\s+payable\s+is|\s+of)?\s*(?:₹|rs\.?|inr)?\s*(\d[\d,.]*)(?![\d.])(?:\s*(k|lac|lakh|lakhs|l|cr)\b)?/i
  );
  const postDep =
    postDepRaw &&
    !/^\s*(?:rent|maint(?:enance)?)\b/i.test(
      working.slice((postDepRaw.index ?? 0) + postDepRaw[0].length, (postDepRaw.index ?? 0) + postDepRaw[0].length + 16)
    )
      ? postDepRaw
      : null;
  const preDepRaw = working.match(
    /(?:^|[+\s,|/(])(?:₹|rs\.?|inr)?\s*(\d[\d,.]*)(?:\s*(k|lac|lakh|lakhs|l|cr)\b)?\s*(?:dep(?:osit)?|security)\b/i
  );
  const preDepPrefix =
    preDepRaw && preDepRaw.index !== undefined
      ? working.slice(Math.max(0, preDepRaw.index - 22), preDepRaw.index)
      : "";
  const preDep =
    preDepRaw && !/\b(?:rent|maint(?:enance)?|brokerage)\b\s*[:=-]?\s*$/i.test(preDepPrefix)
      ? preDepRaw
      : null;
  const depMatch = postDep || preDep;
  if (depMatch) {
    const depCandidate = parseIndianMoney(depMatch[1], depMatch[2]);
    if (depCandidate !== undefined && depCandidate >= 1000 && depCandidate <= 50_000_000) {
      deposit = depCandidate;
    }
    working = working.replace(depMatch[0], " ");
  }

  let rent: number | undefined;
  const rawRentMatches = Array.from(
    working.matchAll(
      /(?:\b(?:rent|price|asking|demanding)\b\s*(?:is|of|at|:|=|\-|\n|\s)*(?:₹|rs\.?|inr)?|(?:₹|rs\.?)\s*|for-rs-)(\d[\d,.]*)(?!\s*(?:bhk|rk|bath|bed|bedroom|photos|pics|km|min|floor|sqft|sq|per\s*sq|\/\s*sq|psf))(?:\s*(k|lac|lakh|lakhs|l)\b)?/gi
    )
  );
  for (const rm of rawRentMatches) {
    const after = working.slice((rm.index ?? 0) + rm[0].length, (rm.index ?? 0) + rm[0].length + 18);
    if (/^\s*(?:per|\/)\s*(?:sq|psf)|^\s*sq\.?\s*ft\b/i.test(after)) continue;
    const candidate = parseIndianMoney(rm[1], rm[2]);
    if (candidate !== undefined && candidate >= 2500 && candidate <= 2_000_000) {
      rent = candidate;
      break;
    }
  }
  if (rent === undefined) {
    const kMatch = working.match(/\b(\d{2,3}(?:\.\d+)?)\s*k\b/i);
    if (kMatch) {
      const kCandidate = parseIndianMoney(kMatch[1], "k");
      if (kCandidate !== undefined && kCandidate >= 2500 && kCandidate <= 2_000_000) {
        rent = kCandidate;
      }
    }
  }

  let areaSqFt: number | undefined;
  const sqftMatch = text.match(/\b(\d{3,4})[\s-]+(?:sq[\s.-]*ft\.?|sqft|ftk|sft)\b/i);
  if (sqftMatch) {
    const val = Number.parseInt(sqftMatch[1], 10);
    if (val >= 150 && val <= 15000) areaSqFt = val;
  }

  let brokerageMonths: number | undefined;
  if (/\b(no\s*brokerage|zero\s*brokerage|owner\s*listed|direct\s*owner|zero\s*broker)\b/i.test(text)) {
    brokerageMonths = 0;
  } else if (/\b(15\s*days?\s*brokerage|half\s*month(?:\s*brokerage)?|brokerage\s*\(?15\s*days\)?)\b/i.test(text)) {
    brokerageMonths = 0.5;
  } else if (/\b(1\s*month\s*brokerage|30\s*days?\s*brokerage|brokerage\s*\(?30\s*days\)?|brokerage\s*applicable)\b/i.test(text)) {
    brokerageMonths = 1;
  }

  let claimedMetroMinutes: number | undefined;
  const metroMinMatch = text.match(
    /(\d{1,2})\s*(?:min(?:s|utes?)?)\s*(?:walk|away|from|to)?\s*(?:metro|station|it\s*park|tech\s*park|highway|orr)/i
  );
  if (metroMinMatch) {
    claimedMetroMinutes = Number.parseInt(metroMinMatch[1], 10);
  }

  return {
    rent,
    maintenance,
    maintenanceIncluded,
    deposit,
    brokerageMonths,
    claimedMetroMinutes,
    bhk,
    areaSqFt,
  };
}

function formatSlugPhrase(slug: string): string {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b(?=[a-z0-9]*\d)[a-z0-9]{6,}\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter((w) => w.length > 1 && !/^\d+$/.test(w))
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function cleanSlugTitle(urlObj: URL): { title: string; localityHint: string } {
  const rawPath = decodeURIComponent(urlObj.pathname).replace(/&id=.*$/i, "");

  // Extract structured locality from Indian portal URLs, e.g.:
  // /property/2-bhk-apartment-for-rent-in-bhayandar-west-mumbai-for-rs-22000-month/8a9f.../detail
  // /2-bhk-flat-for-rent-in-whitefield-bengaluru-spid-X123
  const inLocalityMatch = rawPath.match(
    /(?:^|[/-])in-([a-z0-9-]+?)(?:-for-rs|-rs-|-beyond-|-spid-|-zid-|-pid-|-id-|\d{5,}|\/|$)/i
  );
  // MagicBricks style: ...-FOR-Rent-Bhayandar-West-in-Mumbai
  const mbLocalityMatch = rawPath.match(
    /(?:for-rent|for-sale)-([a-z0-9-]+?)-in-([a-z0-9-]+?)(?:&|\/|$)/i
  );

  let localityHint = "";
  if (inLocalityMatch?.[1]) {
    localityHint = formatSlugPhrase(inLocalityMatch[1]);
  } else if (mbLocalityMatch?.[1] && mbLocalityMatch?.[2]) {
    localityHint = `${formatSlugPhrase(mbLocalityMatch[1])}, ${formatSlugPhrase(mbLocalityMatch[2])}`;
  }

  const pathParts = rawPath
    .split("/")
    .filter(Boolean)
    .join(" ")
    .replace(/[-_]+/g, " ")
    .replace(/\b(spid|zid|pid|nb|property|propertydetails|detail|for|rent|sale|in|bhk|flat|apartment|multistorey|beyond)\b/gi, " ")
    .replace(/\b(?=[a-z0-9]*\d)[a-z0-9]{6,}\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = pathParts
    .split(" ")
    .filter((w) => w.length > 1 && !/^\d+$/.test(w))
    .slice(0, 10);

  const formatted = words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

  return {
    title: formatted || `${urlObj.hostname} Listing`,
    localityHint: localityHint || formatted,
  };
}

interface SafeListingMeta {
  ogTitle?: string;
  ogDescription?: string;
  exactCoords?: { lat: number; lng: number };
  structuredLocation?: string;
  structuredRent?: number;
  structuredDeposit?: number;
  structuredMaint?: number;
  structuredMaintFlag?: boolean;
  structuredSqFt?: number;
  structuredBrokerageMonths?: number;
  imageUrls?: string[];
}

const WAF_BLOCK_TITLE_RE =
  /security\s*alert|security\s*checkup|just a moment|access denied|attention required|verify you are human|please complete the captcha|403|404/i;

function extractStructuredFromMarkdown(md: string): {
  structuredLocation?: string;
  structuredRent?: number;
  structuredDeposit?: number;
  structuredMaint?: number;
  structuredSqFt?: number;
  structuredBrokerageMonths?: number;
  imageUrls?: string[];
} {
  // 1. MagicBricks labels
  const addrMatch = md.match(/(?:^|\n|\|)\s*(?:-\s*)?Address\s*[\n|:]+\s*([^\n|]{4,160})/i);
  const landmarkMatch = md.match(/(?:^|\n|\|)\s*(?:-\s*)?Landmarks?\s*[\n|:]+\s*([^\n|]{4,160})/i);

  // 2. Housing.com heading: "# 2 BHK Flat for Rent ... 1230 sq.ft Hill Ridge Springs, Gachibowli, West Hyderabad, Hyderabad | verified | 43,000"
  const housingHeadMatch = md.match(
    /#\s*[1-5]\s*BHK[^\n]*?sq\.?\s*ft\.?\s+([^\n|]{5,140})/i
  );

  const addrClean = addrMatch?.[1]
    ? cleanAddressNoise(addrMatch[1])
    : housingHeadMatch?.[1]
    ? cleanAddressNoise(housingHeadMatch[1])
    : "";
  const landmarkClean = landmarkMatch?.[1]
    ? landmarkMatch[1]
        .replace(/\b[1-5]\s*bhk\b|\bfurnished\b|\bflat\b|\bon\s*rent\b|\bapartment\b/gi, "")
        .replace(/\s+/g, " ")
        .trim()
    : "";

  const findSafeRupeeRent = () => {
    const rsMatches = md.matchAll(
      /(?:(?:₹|rs\.?)\s*|\bdemanding\s+(?:₹|rs\.?)?\s*)([\d,]{4,9})(?:\s*(?:\/|\s*per\s*)?\s*(?:mo|month|pm))?/gi
    );
    for (const m of rsMatches) {
      const after = md.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 18);
      if (/^\s*(?:per|\/)\s*(?:sq|psf)|^\s*sq\.?\s*ft\b/i.test(after)) continue;
      return m;
    }
    return null;
  };

  const rentM =
    md.match(/(?:^|\n|\|)\s*Rent\s*[\n|:]+\s*(?:₹|rs\.?)?\s*(\d[\d,.]*)(?!\s*(?:bhk|rk|bath|bed))(?:\s*(k|lac|lakh|lakhs|l)\b)?/i) ||
    md.match(/\|\s*verified\s*\|\s*(?:₹|rs\.?)?\s*([\d,]{4,9})/i) ||
    md.match(/total monthly rent is Rs\.?\s*([\d,]{4,9})/i) ||
    findSafeRupeeRent();

  const depM =
    md.match(/(?:Security\s*Deposit|Deposit)\s*[\n|:]+\s*(?:₹|rs\.?)?\s*(\d[\d,.]*)(?:\s*(k|lac|lakh|lakhs|l|cr)\b)?/i) ||
    md.match(/security deposit payable is Rs\.?\s*(\d[\d,.]*)(?:\s*(k|lac|lakh|lakhs|l|cr)\b)?/i) ||
    md.match(/(?:₹|rs\.?)\s*(\d[\d,.]*)\s*(k|lac|lakh|lakhs|l|cr)\b\s*(?:security\s*)?dep(?:osit)?\b/i);

  const maintM =
    md.match(/(?:Monthly\s*Maintenance|Maintenance)\s*[\n|:]+\s*(?:₹|rs\.?)?\s*(\d[\d,.]*)(?:\s*(k|lac|lakh|lakhs|l)\b)?/i) ||
    md.match(/\|\s*Maintenance\s*\|\s*(?:₹|rs\.?)?\s*(\d[\d,.]*)(?:\s*(k|lac|lakh|lakhs|l)\b)?/i);

  const sqftM =
    md.match(/(?:Super\s*(?:Built[\s-]*up)?\s*Area|Built[\s-]*up\s*Area)\s*[\n|:]+\s*([\d,]{3,5})\s*sq/i) ||
    md.match(/#\s*[1-5]\s*BHK[^\n]*?([\d,]{3,5})\s*sq\.?\s*ft/i);

  const brokPipeM = md.match(/\|\s*Brokerage\s*\|\s*(?:₹|rs\.?)?\s*([\d,]{3,9})/i);
  const rawParsedRent = rentM ? parseIndianMoney(rentM[1], rentM[2]) : undefined;
  const parsedRent =
    rawParsedRent !== undefined && rawParsedRent >= 2500 && rawParsedRent <= 2_000_000
      ? rawParsedRent
      : undefined;
  let structuredBrokerageMonths: number | undefined;
  if (brokPipeM && parsedRent && parsedRent > 0) {
    const brokAmt = parseIndianMoney(brokPipeM[1]);
    if (brokAmt !== undefined) {
      structuredBrokerageMonths = Math.round((brokAmt / parsedRent) * 10) / 10;
    }
  }

  const structuredLocation = addrClean || (landmarkClean ? landmarkClean : undefined);

  return {
    structuredLocation: structuredLocation || undefined,
    structuredRent: parsedRent,
    structuredDeposit: depM ? parseIndianMoney(depM[1], depM[2]) : undefined,
    structuredMaint: maintM ? parseIndianMoney(maintM[1], maintM[2]) : undefined,
    structuredSqFt: sqftM ? Number.parseInt(sqftM[1].replace(/,/g, ""), 10) : undefined,
    structuredBrokerageMonths,
  };
}

function cleanAddressNoise(rawAddr: string): string {
  return rawAddr
    .replace(/\s*-\s*(?:Mira Road and Beyond|Navi Mumbai|MMR|Thane|North|South|East|West)\b[^,]*/gi, "")
    .replace(/,\s*(?:Maharashtra|Karnataka|Telangana|Delhi|Haryana|Uttar Pradesh|India)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractEmbeddedPortalMeta(html: string, hostname: string, rawPath = ""): SafeListingMeta {
  const titleMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const descMatch = html.match(
    /<meta[^>]+(?:property=["']og:description["']|name=["']description["'])[^>]+content=["']([^"']+)["']/i
  );

  // Extract MagicBricks structured DOM Address & Landmarks labels when direct HTML succeeds
  const mbAddrMatch = html.match(
    /more-dtl__list--label">\s*Address\s*<\/div>\s*<div[^>]*class="mb-ldp__more-dtl__list--value">([^<]+)<\/div>/i
  );
  const mbAddr = mbAddrMatch?.[1] ? cleanAddressNoise(mbAddrMatch[1]) : undefined;

  // Extract embedded exact GPS coordinates (handling both lat-then-lng and lng-then-lat schemas)
  let exactCoords: { lat: number; lng: number } | undefined;
  const latFirst =
    html.match(/"latitude"\s*:\s*"?(\d{1,2}\.\d{3,})"?[^}]{0,120}"longitude"\s*:\s*"?(\d{1,2}\.\d{3,})"?/i) ||
    html.match(/"lat"\s*:\s*"?(\d{1,2}\.\d{3,})"?[^}]{0,120}"(?:lng|lon|long|longitude)"\s*:\s*"?(\d{1,2}\.\d{3,})"?/i);
  const lngFirst = html.match(
    /"longitude"\s*:\s*"?(\d{1,2}\.\d{3,})"?[^}]{0,120}"latitude"\s*:\s*"?(\d{1,2}\.\d{3,})"?/i
  );
  if (latFirst) {
    const lat = Number.parseFloat(latFirst[1]);
    const lng = Number.parseFloat(latFirst[2]);
    if (lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98) {
      exactCoords = { lat, lng };
    }
  } else if (lngFirst) {
    const lng = Number.parseFloat(lngFirst[1]);
    const lat = Number.parseFloat(lngFirst[2]);
    if (lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98) {
      exactCoords = { lat, lng };
    }
  }

  const isCorpNoise = (val?: string) =>
    Boolean(
      val &&
        (/magicbricks|times centre|film city|realty services|nobroker\.in|99acres|housing\.com|info edge/i.test(val) ||
          /^\d+_[A-Z_]+$/i.test(val.trim()))
    );

  const grabJsonStr = (key: string) => {
    const m = html.match(new RegExp(`"${key}"\\s*:\\s*"([^"\\\\]{2,140})"`, "i"));
    const v = m?.[1]?.trim();
    return v && !isCorpNoise(v) ? v : undefined;
  };
  const grabJsonNum = (key: string) => {
    const m = html.match(new RegExp(`"${key}"\\s*:\\s*"?([\\d,]{3,9})"?`, "i"));
    return m ? Number.parseInt(m[1].replace(/,/g, ""), 10) : undefined;
  };

  // Also check Housing.com "coords":[lat,lng] & 99acres/Housing locality keys
  if (!exactCoords) {
    const coordsArr = html.match(/"coords"\s*:\s*\[\s*"?(\d{1,2}\.\d{3,})"?\s*,\s*"?(\d{1,2}\.\d{3,})"?\s*\]/i);
    if (coordsArr) {
      const lat = Number.parseFloat(coordsArr[1]);
      const lng = Number.parseFloat(coordsArr[2]);
      if (lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98) {
        exactCoords = { lat, lng };
      }
    }
  }

  const street = grabJsonStr("street") || grabJsonStr("streetAddress") || grabJsonStr("formattedAddress");
  const society = grabJsonStr("society") || grabJsonStr("buildingName") || grabJsonStr("SOCIETY_NAME") || grabJsonStr("projectName");
  const locality =
    grabJsonStr("localityName") ||
    grabJsonStr("LOCALITY_NAME") ||
    grabJsonStr("subLocality") ||
    grabJsonStr("locality") ||
    grabJsonStr("addressLocality");
  const ownerDesc = grabJsonStr("description") || grabJsonStr("propertyDesc") || grabJsonStr("PROPERTY_DESC");

  const maintBoolMatch = html.match(/"maintenance"\s*:\s*(true|false)/i);
  const structuredMaintFlag =
    maintBoolMatch ? maintBoolMatch[1].toLowerCase() === "true" : undefined;

  const structuredLocation =
    mbAddr || [society, street, locality].filter(Boolean).join(", ") || undefined;

  // MagicBricks head GeoCoordinates can point to a coarse centroid; 99acres JSON-LD can drop Bangalore East Kammanahalli
  const suppressRoughGeo =
    (hostname.includes("magicbricks") &&
      Boolean(structuredLocation && /\b(road|feet|ft|marg|street|tower|sector|phase)\b/i.test(structuredLocation))) ||
    (hostname.includes("99acres") &&
      /\b(whitefield|indiranagar|koramangala|hinjewadi|gachibowli|baner|wakad|powai|thane|bhayandar)\b/i.test(rawPath));

  const imageUrls: string[] = [];
  const imgMatches = html.matchAll(
    /https:\/\/(?:images|assets|img|mediacdn|housing-images|is1-\d+\.housingcdn|cdn\.nobroker|img\.staticmb|imagecdn\.99acres|newprojects\.99acres)[^"'\s<>)]+\.(?:jpg|jpeg|png|webp)(?:\?[^"'\s<>)]*)?/gi
  );
  const seenImgs = new Set<string>();
  for (const m of imgMatches) {
    const url = m[0];
    if (/logo|icon|avatar|badge|banner|favicon|sprite/i.test(url)) continue;
    if (!seenImgs.has(url)) {
      seenImgs.add(url);
      imageUrls.push(url);
      if (imageUrls.length >= 6) break;
    }
  }

  const rentCandidate =
    grabJsonNum("rent") ??
    grabJsonNum("PRICE") ??
    grabJsonNum("Min_Price") ??
    grabJsonNum("displayPrice");
  const validStructuredRent =
    rentCandidate !== undefined && rentCandidate >= 2500 && rentCandidate <= 2_000_000
      ? rentCandidate
      : undefined;
  const rawBrok = grabJsonNum("Brokerage");
  const structuredBrokerageMonths =
    rawBrok !== undefined && validStructuredRent
      ? Math.round((rawBrok / validStructuredRent) * 10) / 10
      : undefined;

  return {
    ogTitle: titleMatch?.[1]?.trim(),
    ogDescription: [descMatch?.[1]?.trim(), ownerDesc].filter(Boolean).join(" ").trim(),
    exactCoords: suppressRoughGeo ? undefined : exactCoords,
    structuredLocation,
    structuredRent: validStructuredRent,
    structuredDeposit: grabJsonNum("deposit") ?? grabJsonNum("securityDeposit") ?? grabJsonNum("DEPOSIT"),
    structuredMaint:
      grabJsonNum("maintenanceAmount") ??
      grabJsonNum("maintenanceCharges") ??
      grabJsonNum("Maintanance_Charges"),
    structuredMaintFlag,
    structuredSqFt:
      grabJsonNum("propertySize") ??
      grabJsonNum("BUILTUP_AREA") ??
      grabJsonNum("SUPER_AREA") ??
      grabJsonNum("builtUpArea"),
    structuredBrokerageMonths,
    imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
  };
}

async function fetchSafeListingOgMeta(urlObj: URL): Promise<SafeListingMeta> {
  if (urlObj.protocol !== "https:" || !ALLOWED_PORTAL_HOSTS.has(urlObj.hostname.toLowerCase())) {
    return {};
  }

  const hostLower = urlObj.hostname.toLowerCase();

  // 1. Try fast public HTML fetch first (works cleanly on NoBroker, captures GeoCoordinates, rent, deposit, society)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3600);
    const res = await fetch(urlObj.toString(), {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-IN,en;q=0.9",
      },
      redirect: "follow",
    });
    clearTimeout(timer);
    const redirectedHost = (() => {
      try {
        return new URL(res.url).hostname.toLowerCase();
      } catch {
        return "";
      }
    })();
    if (res.ok && redirectedHost && ALLOWED_PORTAL_HOSTS.has(redirectedHost)) {
      const html = (await res.text()).slice(0, 1_100_000);
      const parsedMeta = extractEmbeddedPortalMeta(html, hostLower, urlObj.pathname);
      const isBlockedHtml =
        (parsedMeta.ogTitle && WAF_BLOCK_TITLE_RE.test(parsedMeta.ogTitle)) ||
        /complete the captcha|security checkup/i.test(html.slice(0, 8000));
      if (!isBlockedHtml && (parsedMeta.exactCoords || parsedMeta.structuredLocation || parsedMeta.ogTitle)) {
        return parsedMeta;
      }
    }
  } catch {
    // Fall back to Firecrawl v2 below when portals block direct datacenter fetches (e.g. MagicBricks/Housing/99acres)
  }

  // 2. Firecrawl v2 fallback for WAF/Cloudflare/JS-gated portals (skip known CAPTCHA-gated /v2/scrape on 99acres)
  const firecrawlKey = process.env.FIRECRAWL_API_KEY;
  const bareHost = hostLower.replace(/^www\./, "");
  if (firecrawlKey) {
    if (!bareHost.includes("99acres.com")) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6500);
        const fcRes = await fetch("https://api.firecrawl.dev/v2/scrape", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${firecrawlKey}`,
          },
          body: JSON.stringify({
            url: urlObj.toString(),
            formats: ["markdown"],
            onlyMainContent: true,
          }),
        });
        clearTimeout(timer);
        if (fcRes.ok) {
          const fcData = (await fcRes.json()) as {
            data?: { metadata?: { title?: string; description?: string }; markdown?: string };
          };
          const fullMd = fcData.data?.markdown || "";
          const fcTitle = fcData.data?.metadata?.title?.trim();
          const isCaptchaMd =
            /complete the captcha|security checkup|verify you are human/i.test(fullMd) ||
            (fcTitle && WAF_BLOCK_TITLE_RE.test(fcTitle));
          if (!isCaptchaMd) {
            const mdParsed = extractStructuredFromMarkdown(fullMd);
            const mdImgs = [
              ...new Set(
                [...fullMd.matchAll(/https:\/\/[^\s)"'<>]+\.(?:jpg|jpeg|png|webp)(?:\?[^\s)"'<>]*)?/gi)]
                  .map((m) => m[0])
                  .filter((u) => !/logo|icon|avatar|badge|banner|favicon|sprite/i.test(u))
              ),
            ].slice(0, 6);
            const mdExcerpt = fullMd.slice(0, 3200);
            if (mdExcerpt || fcTitle) {
              return {
                ogTitle: fcTitle,
                ogDescription: [fcData.data?.metadata?.description, mdExcerpt].filter(Boolean).join(" ").trim(),
                imageUrls: mdImgs.length > 0 ? mdImgs : undefined,
                ...mdParsed,
              };
            }
          }
        }
      } catch {
        // Fall through to search rescue below
      }
    }

    // 3. Firecrawl v2/search rescue using bare domain + listing ID (merges matching SPID snippets across Google results)
    try {
      const idMatch = urlObj.href.match(/(?:spid-|id=)([A-Za-z0-9]+)/i);
      const listingId = idMatch?.[1];
      const queries = listingId
        ? [`site:${bareHost} ${listingId}`, `${bareHost.split(".")[0]} ${listingId} rent`]
        : [`site:${bareHost} ${urlObj.pathname.split("/").filter(Boolean).slice(-1)[0]?.replace(/-/g, " ") || ""}`];

      const searchResponses = await Promise.all(
        queries.map(async (q) => {
          try {
            const sRes = await fetch("https://api.firecrawl.dev/v2/search", {
              method: "POST",
              signal: AbortSignal.timeout(4800),
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${firecrawlKey}`,
              },
              body: JSON.stringify({ query: q, limit: 3 }),
            });
            if (!sRes.ok) return [];
            const sJson = (await sRes.json()) as {
              data?: { web?: Array<{ url?: string; title?: string; description?: string }> };
            };
            return sJson.data?.web || [];
          } catch {
            return [];
          }
        })
      );

      const allHits = searchResponses.flat();
      const matchingHits = listingId
        ? allHits.filter((h) => h.url && h.url.toLowerCase().includes(listingId.toLowerCase()))
        : allHits.slice(0, 1);

      if (matchingHits.length > 0) {
        const mergedTitle = matchingHits.find((h) => h.title)?.title?.trim();
        const mergedDesc = [...new Set(matchingHits.map((h) => h.description?.trim()).filter(Boolean))].join(" · ");
        const combinedSnippet = `${mergedTitle || ""} ${mergedDesc}`.trim();
        const mdParsed = extractStructuredFromMarkdown(combinedSnippet);
        return {
          ogTitle: mergedTitle,
          ogDescription: mergedDesc,
          ...mdParsed,
        };
      }
    } catch {
      // Ignore search timeout
    }
  }

  return {};
}

export interface ParsedListing {
  portalSource: PortalSource;
  originalUrl?: string;
  city: CityName;
  propertyTitle: string;
  localityQuery: string;
  exactCoords?: { lat: number; lng: number };
  isUserOverridePin: boolean;
  bhkLabel: string;
  areaSqFt: number | null;
  advertisedRent: number;
  rentProvided: boolean;
  rentIsOverride: boolean;
  maintenance: number;
  maintenanceProvided: boolean;
  maintenanceIsOverride: boolean;
  maintenanceIncluded: boolean;
  deposit: number;
  depositProvided: boolean;
  depositIsOverride: boolean;
  brokerageMonths: number;
  brokerageProvided: boolean;
  brokerageIsOverride: boolean;
  claimedMetroMinutes: number | null;
  imageUrls?: string[];
  combinedRawText: string;
}

export async function parseListingInput(input: AuditInput): Promise<ParsedListing> {
  const raw = input.listingInput.trim();
  const extraText = (input.listingText || "").trim();
  const portalSource = detectPortalSource(raw);

  let originalUrl: string | undefined;
  let urlDerivedTitle = "";
  let slugLocalityHint = "";
  let ogText = "";
  let exactCoords: { lat: number; lng: number } | undefined;
  let structuredLocation = "";
  let metaRent: number | undefined;
  let metaDeposit: number | undefined;
  let metaMaint: number | undefined;
  let metaMaintFalse = false;
  let metaSqFt: number | undefined;
  let metaBrokerageMonths: number | undefined;
  let imageUrls: string[] | undefined;

  if (/^https?:\/\//i.test(raw)) {
    try {
      const urlObj = new URL(raw);
      originalUrl = urlObj.toString();

      // Support direct Google Maps URLs containing /place/<Name>/@<lat>,<lng>
      const gmapsCoords = raw.match(/@(\d{1,2}\.\d{3,}),(\d{1,2}\.\d{3,})/);
      if (gmapsCoords) {
        const gLat = Number.parseFloat(gmapsCoords[1]);
        const gLng = Number.parseFloat(gmapsCoords[2]);
        if (gLat >= 6 && gLat <= 38 && gLng >= 68 && gLng <= 98) {
          exactCoords = { lat: gLat, lng: gLng };
        }
      }
      const gmapsPlace = urlObj.pathname.match(/\/maps\/place\/([^/]+)/i);
      if (gmapsPlace?.[1]) {
        const placeName = decodeURIComponent(gmapsPlace[1]).replace(/\+/g, " ").trim();
        if (placeName) {
          urlDerivedTitle = placeName;
          slugLocalityHint = placeName;
        }
      }

      const slug = cleanSlugTitle(urlObj);
      if (!urlDerivedTitle) urlDerivedTitle = slug.title;
      if (!slugLocalityHint) slugLocalityHint = slug.localityHint;
      const meta = await fetchSafeListingOgMeta(urlObj);
      if (meta.exactCoords) exactCoords = meta.exactCoords;
      if (meta.structuredLocation) structuredLocation = meta.structuredLocation;
      if (meta.structuredRent && meta.structuredRent >= 2500) metaRent = meta.structuredRent;
      if (meta.structuredDeposit && meta.structuredDeposit > 0) metaDeposit = meta.structuredDeposit;
      if (meta.structuredMaint && meta.structuredMaint > 0) metaMaint = meta.structuredMaint;
      if (meta.structuredMaintFlag === false) metaMaintFalse = true;
      if (meta.structuredSqFt && meta.structuredSqFt >= 150) metaSqFt = meta.structuredSqFt;
      if (meta.structuredBrokerageMonths !== undefined) {
        metaBrokerageMonths = meta.structuredBrokerageMonths;
      }
      if (meta.imageUrls && meta.imageUrls.length > 0) {
        imageUrls = meta.imageUrls;
      }

      if (meta.ogTitle) {
        const cleanedMetaTitle = meta.ogTitle
          .replace(/\s*\|\s*(99acres|magicbricks|nobroker|housing|squareyards).*$/i, "")
          .replace(/\s*-\s*WITHOUT BROKERAGE.*$/i, "")
          .trim();
        // Ignore generic anti-bot/error/homepage titles that lose the URL locality
        if (
          cleanedMetaTitle.length > 5 &&
          !/just a moment|access denied|attention required|403|404|nobroker|magicbricks|99acres|google\s*maps|without\s*brokerage|property\s*(?:portal|site|in\s*india)|real\s*estate\s*in\s*india/i.test(
            cleanedMetaTitle
          )
        ) {
          urlDerivedTitle = cleanedMetaTitle;
        }
      }
      if (meta.ogDescription) {
        ogText = meta.ogDescription;
      }
    } catch {
      // Fall back to treating raw string as plain text
    }
  }

  // Keep listing-identity text strictly separate from generic page footer/sidebar noise
  const identityText = [raw, urlDerivedTitle, structuredLocation, slugLocalityHint, extraText]
    .filter(Boolean)
    .join(" ");
  const moneySourceText = [identityText, ogText].filter(Boolean).join(" ");
  const city = inferCity(identityText, input.city);
  const extracted = extractMoneySignals(moneySourceText);
  const maintenanceIncluded =
    input.maintenanceIncluded ??
    (extracted.maintenanceIncluded || (metaMaintFalse && !metaMaint));

  const cleanPlainTitle = originalUrl
    ? urlDerivedTitle || slugLocalityHint || "Audited Property Listing"
    : raw
        .replace(/(?:\+\s*)?(?:₹|rs\.?|inr)?\s*\d[\d,.]*\s*(?:k|lakh|lakhs|l|cr)?\s*(?:maint(?:enance)?|dep(?:osit)?|security)\b/gi, "")
        .replace(/\b(?:dep(?:osit)?|maint(?:enance)?)\s*[:=-]?\s*(?:₹|rs\.?|inr)?\s*[\d.,]+\s*(?:k|l|lakhs?|cr)?\b/gi, "")
        .replace(/\b(?:maint(?:enance)?\s*(?:is\s*)?(?:included|incl\.?|inclusive|nil|free)|(?:included|inclusive\s*of|including)\s*maint(?:enance)?)\b/gi, "")
        .replace(/(?:₹|rs\.?|inr)\s*\d[\d,.]*\s*(?:k|lakh|lakhs|l)?/gi, "")
        .replace(/\b\d{1,3}(?:\.\d+)?\s*k\b/gi, "")
        .replace(/\b\d{1,2}\s*min(?:s|utes?)?\s*(?:walk|away|from|to)?\s*(?:metro|station|it\s*park|tech\s*park)\b/gi, "")
        .replace(/\b(?:no\s*brokerage|zero\s*brokerage|token\s*advance|urgent|nri\s*owner\s*shifting|transfer\s*\d+)\b/gi, "")
        .replace(/[+—|,-]+\s*$/g, "")
        .replace(/\s{2,}/g, " ")
        .trim() || raw;

  const hasUserRentOverride = Boolean(input.advertisedRent && input.advertisedRent > 0);
  const extractedRent = metaRent ?? extracted.rent;
  const advertisedRent = hasUserRentOverride
    ? (input.advertisedRent as number)
    : extractedRent ?? 0;
  const rentProvided = hasUserRentOverride || Boolean(extractedRent && extractedRent > 0);

  const hasUserMaintOverride = input.maintenance !== undefined && input.maintenance >= 0;
  const extractedMaint = metaMaint ?? extracted.maintenance;
  const maintenance = maintenanceIncluded
    ? 0
    : hasUserMaintOverride
    ? (input.maintenance as number)
    : extractedMaint ?? 0;
  const maintenanceProvided =
    maintenanceIncluded || hasUserMaintOverride || (extractedMaint !== undefined && extractedMaint >= 0);

  const hasUserDepOverride = Boolean(input.deposit && input.deposit > 0);
  const extractedDep = metaDeposit ?? extracted.deposit;
  const deposit = hasUserDepOverride
    ? (input.deposit as number)
    : extractedDep ?? 0;
  const depositProvided = hasUserDepOverride || Boolean(extractedDep && extractedDep > 0);

  const hasUserBrokOverride = input.brokerageMonths !== undefined && input.brokerageMonths >= 0;
  const extractedBrok =
    metaBrokerageMonths ??
    extracted.brokerageMonths ??
    (portalSource === "NoBroker" ? 0 : undefined);
  const brokerageMonths = hasUserBrokOverride
    ? (input.brokerageMonths as number)
    : extractedBrok ?? 0;
  const brokerageProvided = hasUserBrokOverride || extractedBrok !== undefined;

  const isUserOverridePin = Boolean(
    typeof input.overrideLat === "number" &&
      typeof input.overrideLng === "number" &&
      input.overrideLat >= 6 &&
      input.overrideLat <= 38 &&
      input.overrideLng >= 68 &&
      input.overrideLng <= 98
  );
  if (isUserOverridePin) {
    exactCoords = { lat: input.overrideLat as number, lng: input.overrideLng as number };
  }

  const claimedMetroMinutes =
    input.claimedMetroMinutes !== undefined && input.claimedMetroMinutes > 0
      ? input.claimedMetroMinutes
      : extracted.claimedMetroMinutes ?? null;

  // Build focused geocoding query: prefer structured HTML street/society/locality before bare URL slug
  const titleLocalityExtract = cleanPlainTitle.match(
    /\bin\s+([a-z0-9\s,.-]+?)(?:\s+for\s+rent|\s+beyond|\s*$)/i
  );
  const rawGeoBase =
    (originalUrl && structuredLocation ? structuredLocation : "") ||
    (originalUrl && slugLocalityHint ? slugLocalityHint : "") ||
    (titleLocalityExtract?.[1] ? titleLocalityExtract[1] : cleanPlainTitle);

  const localityQuery = rawGeoBase
    .replace(/\b([1-5]\s*(?:\.\d)?\s*bhk|1\s*rk|studio|semi[- ]?furnished|fully[- ]?furnished|unfurnished|for\s+rent|for\s+sale|flat|apartment|house|independent|beyond)\b/gi, "")
    .replace(/[-—|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    portalSource,
    originalUrl,
    city,
    propertyTitle: cleanPlainTitle,
    localityQuery: localityQuery || slugLocalityHint || raw,
    exactCoords,
    isUserOverridePin,
    bhkLabel: extracted.bhk || "2 BHK",
    areaSqFt: metaSqFt ?? extracted.areaSqFt ?? null,
    advertisedRent,
    rentProvided,
    rentIsOverride: hasUserRentOverride,
    maintenance,
    maintenanceProvided,
    maintenanceIsOverride: hasUserMaintOverride || Boolean(input.maintenanceIncluded),
    maintenanceIncluded,
    deposit,
    depositProvided,
    depositIsOverride: hasUserDepOverride,
    brokerageMonths,
    brokerageProvided,
    brokerageIsOverride: hasUserBrokOverride,
    claimedMetroMinutes,
    imageUrls,
    combinedRawText: identityText,
  };
}

export function splitCsvRow(row: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '"') {
      if (inQuotes && row[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cols.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

export function parseBulkLines(rawText: string, city: CityName, workplace: string): AuditInput[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);

  // Detect CSV header
  if (lines.length >= 2 && lines[0].includes(",") && /listing|title|url|address|rent/i.test(lines[0])) {
    const headers = splitCsvRow(lines[0]).map((h) => h.toLowerCase());
    return lines.slice(1, 13).map((row) => {
      const cols = splitCsvRow(row);
      const getCol = (names: string[]) => {
        const idx = headers.findIndex((h) => names.some((n) => h.includes(n)));
        return idx >= 0 ? cols[idx] || "" : "";
      };
      const listingInput = getCol(["listing", "url", "title", "address", "society"]) || cols[0] || "";
      const rentNum = Number.parseFloat(getCol(["rent", "price"]));
      const maintNum = Number.parseFloat(getCol(["maint"]));
      const depNum = Number.parseFloat(getCol(["dep"]));
      const metroNum = Number.parseFloat(getCol(["metro", "claim"]));
      return {
        listingInput,
        workplace,
        city,
        advertisedRent: Number.isFinite(rentNum) && rentNum >= 0 ? rentNum : undefined,
        maintenance: Number.isFinite(maintNum) && maintNum >= 0 ? maintNum : undefined,
        deposit: Number.isFinite(depNum) && depNum >= 0 ? depNum : undefined,
        claimedMetroMinutes: Number.isFinite(metroNum) && metroNum >= 0 ? metroNum : undefined,
      };
    });
  }

  return lines.slice(0, 12).map((line) => ({
    listingInput: line,
    workplace,
    city,
  }));
}
