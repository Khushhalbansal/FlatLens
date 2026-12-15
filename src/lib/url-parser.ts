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
]);

const CITY_HINTS: Array<{ city: CityName; patterns: RegExp }> = [
  {
    city: "Bengaluru",
    patterns:
      /\b(bengaluru|bangalore|whitefield|indiranagar|koramangala|hsr|bellandur|marathahalli|electronic city|sarjapur|hebbal|yelahanka|jayanagar|jp nagar|hoodi|btm|mahadevapura|varthur|panathur)\b/i,
  },
  {
    city: "Mumbai",
    patterns:
      /\b(mumbai|bandra|andheri|powai|lower parel|worli|thane|navi mumbai|chembur|goregaon|malad|kandivali|dadar|kurla|bkc|vikhroli|ghatkopar|borivali)\b/i,
  },
  {
    city: "Delhi NCR",
    patterns:
      /\b(delhi|gurugram|gurgaon|noida|greater noida|faridabad|ghaziabad|dwarka|saket|hauz khas|vasant kunj|dlf phase|golf course road|sohna|indirapuram)\b/i,
  },
  {
    city: "Hyderabad",
    patterns:
      /\b(hyderabad|gachibowli|hitec|madhapur|kondapur|kokapet|jubilee hills|banjara hills|miyapur|kukatpally|manikonda|nallagandla|financial district)\b/i,
  },
  {
    city: "Pune",
    patterns:
      /\b(pune|hinjewadi|wakad|baner|balewadi|kharadi|viman nagar|koregaon park|kalyani nagar|magarpatta|hadapsar|aundh|kothrud|pimpri|chinchwad)\b/i,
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
  deposit?: number;
  brokerageMonths?: number;
  claimedMetroMinutes?: number;
  bhk?: string;
} {
  const bhkMatch = text.match(/\b([1-5]\s*(?:\.\d)?\s*bhk|1\s*rk|studio)\b/i);
  const bhk = bhkMatch ? bhkMatch[1].toUpperCase().replace(/\s+/g, " ") : undefined;

  // Track matched spans so deposit/maintenance numbers aren't double-counted as rent
  let working = text;

  let maintenance: number | undefined;
  const preMaint = working.match(
    /(?:\+\s*)?(?:₹|rs\.?|inr)?\s*(\d[\d,.]*)\s*(k|lakh|lakhs|l)?\s*(?:maint(?:enance)?|soc(?:iety)?\s*charges?)\b/i
  );
  const postMaint = !preMaint
    ? working.match(
        /\b(?:maint(?:enance)?|soc(?:iety)?\s*charges?)\s*[:=-]\s*(?:₹|rs\.?|inr)?\s*(\d[\d,.]*)\s*(k|lakh|lakhs|l)?/i
      )
    : null;
  const maintMatch = preMaint || postMaint;
  if (maintMatch) {
    maintenance = parseIndianMoney(maintMatch[1], maintMatch[2]);
    working = working.replace(maintMatch[0], " ");
  }

  let deposit: number | undefined;
  const preDep = working.match(
    /(?:₹|rs\.?|inr)?\s*(\d[\d,.]*)\s*(k|lakh|lakhs|l|cr)?\s*(?:dep(?:osit)?|security)\b/i
  );
  const postDep = !preDep
    ? working.match(
        /\b(?:dep(?:osit)?|security)\s*[:=-]?\s*(?:₹|rs\.?|inr)?\s*(\d[\d,.]*)\s*(k|lakh|lakhs|l|cr)?/i
      )
    : null;
  const depMatch = preDep || postDep;
  if (depMatch) {
    deposit = parseIndianMoney(depMatch[1], depMatch[2]);
    working = working.replace(depMatch[0], " ");
  }

  let rent: number | undefined;
  const explicitRent = working.match(
    /(?:\b(?:rent|price|asking)\b\s*[:=-]?\s*(?:₹|rs\.?|inr)?|(?:₹|rs\.?)\s*)(\d[\d,.]*)\s*(k|lakh|lakhs|l)?/i
  );
  if (explicitRent) {
    rent = parseIndianMoney(explicitRent[1], explicitRent[2]);
  } else {
    const kMatch = working.match(/\b(\d{2,3}(?:\.\d+)?)\s*k\b/i);
    if (kMatch) rent = parseIndianMoney(kMatch[1], "k");
  }

  let brokerageMonths: number | undefined;
  if (/\b(no\s*brokerage|zero\s*brokerage|owner\s*listed|direct\s*owner)\b/i.test(text)) {
    brokerageMonths = 0;
  } else if (/\b(15\s*days?\s*brokerage|half\s*month)\b/i.test(text)) {
    brokerageMonths = 0.5;
  } else if (/\b(1\s*month\s*brokerage|brokerage\s*applicable)\b/i.test(text)) {
    brokerageMonths = 1;
  }

  let claimedMetroMinutes: number | undefined;
  const metroMinMatch = text.match(
    /(\d{1,2})\s*(?:min(?:s|utes?)?)\s*(?:walk|away|from|to)?\s*(?:metro|station|it\s*park|tech\s*park|highway|orr)/i
  );
  if (metroMinMatch) {
    claimedMetroMinutes = Number.parseInt(metroMinMatch[1], 10);
  }

  return { rent, maintenance, deposit, brokerageMonths, claimedMetroMinutes, bhk };
}

function cleanSlugTitle(urlObj: URL): { title: string; localityHint: string } {
  const pathParts = urlObj.pathname
    .split("/")
    .filter(Boolean)
    .join(" ")
    .replace(/[-_]+/g, " ")
    .replace(/\b(spid|zid|pid|nb|property|for|rent|sale|in|bhk|flat|apartment)\b/gi, " ")
    // Strip alphanumeric/hex listing IDs (tokens with digits), preserving alphabetic locality names
    .replace(/\b(?=[a-z0-9]*\d)[a-z0-9]{6,}\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = pathParts
    .split(" ")
    .filter((w) => w.length > 1 && !/^\d+$/.test(w))
    .slice(0, 10);

  const formatted = words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return {
    title: formatted || `${urlObj.hostname} Listing`,
    localityHint: formatted,
  };
}

async function fetchSafeListingOgMeta(
  urlObj: URL
): Promise<{ ogTitle?: string; ogDescription?: string }> {
  if (urlObj.protocol !== "https:" || !ALLOWED_PORTAL_HOSTS.has(urlObj.hostname.toLowerCase())) {
    return {};
  }

  // Optional Firecrawl upgrade for full JS-rendered property portal pages
  const firecrawlKey = process.env.FIRECRAWL_API_KEY;
  if (firecrawlKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const fcRes = await fetch("https://api.firecrawl.dev/v1/scrape", {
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
        const md = (fcData.data?.markdown || "").slice(0, 2500);
        if (md || fcData.data?.metadata?.title) {
          return {
            ogTitle: fcData.data?.metadata?.title?.trim(),
            ogDescription: [fcData.data?.metadata?.description, md].filter(Boolean).join(" ").trim(),
          };
        }
      }
    } catch {
      // Fall back to lightweight public HTML meta fetch below
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const res = await fetch(urlObj.toString(), {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; FlatLensTruthBot/1.0)",
        Accept: "text/html",
      },
      redirect: "manual",
    });
    clearTimeout(timer);
    if (!res.ok) return {};
    const html = (await res.text()).slice(0, 60_000);
    const titleMatch =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const descMatch = html.match(
      /<meta[^>]+(?:property=["']og:description["']|name=["']description["'])[^>]+content=["']([^"']+)["']/i
    );
    return {
      ogTitle: titleMatch?.[1]?.trim(),
      ogDescription: descMatch?.[1]?.trim(),
    };
  } catch {
    return {};
  }
}

export interface ParsedListing {
  portalSource: PortalSource;
  originalUrl?: string;
  city: CityName;
  propertyTitle: string;
  localityQuery: string;
  bhkLabel: string;
  advertisedRent: number;
  maintenance: number;
  deposit: number;
  brokerageMonths: number;
  claimedMetroMinutes: number | null;
  combinedRawText: string;
}

const DEFAULT_CITY_RENTS: Record<CityName, number> = {
  Bengaluru: 38000,
  Mumbai: 52000,
  "Delhi NCR": 34000,
  Hyderabad: 32000,
  Pune: 29000,
};

export async function parseListingInput(input: AuditInput): Promise<ParsedListing> {
  const raw = input.listingInput.trim();
  const extraText = (input.listingText || "").trim();
  const portalSource = detectPortalSource(raw);

  let originalUrl: string | undefined;
  let urlDerivedTitle = "";
  let ogText = "";

  if (/^https?:\/\//i.test(raw)) {
    try {
      const urlObj = new URL(raw);
      originalUrl = urlObj.toString();
      const slug = cleanSlugTitle(urlObj);
      urlDerivedTitle = slug.title;
      const meta = await fetchSafeListingOgMeta(urlObj);
      if (meta.ogTitle) {
        urlDerivedTitle = meta.ogTitle.replace(/\s*[|\-–].*(99acres|magicbricks|nobroker|housing).*$/i, "").trim();
      }
      if (meta.ogDescription) {
        ogText = meta.ogDescription;
      }
    } catch {
      // Fall back to treating raw string as plain text
    }
  }

  const combinedRawText = [raw, urlDerivedTitle, ogText, extraText].filter(Boolean).join(" ");
  const city = inferCity(combinedRawText, input.city);
  const extracted = extractMoneySignals(combinedRawText);

  const cleanPlainTitle = originalUrl
    ? urlDerivedTitle || "Audited Property Listing"
    : raw
        .replace(/(?:\+\s*)?(?:₹|rs\.?|inr)?\s*\d[\d,.]*\s*(?:k|lakh|lakhs|l|cr)?\s*(?:maint(?:enance)?|dep(?:osit)?|security)\b/gi, "")
        .replace(/\b(?:dep(?:osit)?|maint(?:enance)?)\s*[:=-]?\s*(?:₹|rs\.?|inr)?\s*[\d.,]+\s*(?:k|l|lakhs?|cr)?\b/gi, "")
        .replace(/(?:₹|rs\.?|inr)\s*\d[\d,.]*\s*(?:k|lakh|lakhs|l)?/gi, "")
        .replace(/\b\d{1,3}(?:\.\d+)?\s*k\b/gi, "")
        .replace(/\b\d{1,2}\s*min(?:s|utes?)?\s*(?:walk|away|from|to)?\s*(?:metro|station|it\s*park|tech\s*park)\b/gi, "")
        .replace(/\b(?:no\s*brokerage|zero\s*brokerage|token\s*advance|urgent|nri\s*owner\s*shifting|transfer\s*\d+)\b/gi, "")
        .replace(/[+—|,-]+\s*$/g, "")
        .replace(/\s{2,}/g, " ")
        .trim() || raw;

  const advertisedRent =
    input.advertisedRent && input.advertisedRent > 0
      ? input.advertisedRent
      : extracted.rent ?? DEFAULT_CITY_RENTS[city];

  const maintenance =
    input.maintenance !== undefined && input.maintenance >= 0
      ? input.maintenance
      : extracted.maintenance ?? 0;

  const deposit =
    input.deposit && input.deposit > 0
      ? input.deposit
      : extracted.deposit ?? advertisedRent * 5;

  const brokerageMonths =
    input.brokerageMonths !== undefined && input.brokerageMonths >= 0
      ? input.brokerageMonths
      : extracted.brokerageMonths ?? (portalSource === "NoBroker" ? 0 : 1);

  const claimedMetroMinutes =
    input.claimedMetroMinutes !== undefined && input.claimedMetroMinutes > 0
      ? input.claimedMetroMinutes
      : extracted.claimedMetroMinutes ?? null;

  // Build focused geocoding query by stripping pricing/BHK tokens
  const localityQuery = cleanPlainTitle
    .replace(/\b([1-5]\s*(?:\.\d)?\s*bhk|1\s*rk|studio|semi[- ]?furnished|fully[- ]?furnished|unfurnished|for rent|flat|apartment)\b/gi, "")
    .replace(/[-—|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    portalSource,
    originalUrl,
    city,
    propertyTitle: cleanPlainTitle,
    localityQuery: localityQuery || raw,
    bhkLabel: extracted.bhk || "2 BHK",
    advertisedRent,
    maintenance,
    deposit,
    brokerageMonths,
    claimedMetroMinutes,
    combinedRawText,
  };
}

export function parseBulkLines(rawText: string, city: CityName, workplace: string): AuditInput[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);

  // Detect CSV header
  if (lines.length >= 2 && lines[0].includes(",") && /listing|title|url|address|rent/i.test(lines[0])) {
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    return lines.slice(1, 16).map((row) => {
      const cols = row.split(",").map((c) => c.trim());
      const getCol = (names: string[]) => {
        const idx = headers.findIndex((h) => names.some((n) => h.includes(n)));
        return idx >= 0 ? cols[idx] : "";
      };
      const listingInput = getCol(["listing", "url", "title", "address", "society"]) || cols[0];
      const rentNum = Number.parseFloat(getCol(["rent", "price"]));
      const maintNum = Number.parseFloat(getCol(["maint"]));
      const depNum = Number.parseFloat(getCol(["dep"]));
      const metroNum = Number.parseFloat(getCol(["metro", "claim"]));
      return {
        listingInput,
        workplace,
        city,
        advertisedRent: Number.isFinite(rentNum) ? rentNum : undefined,
        maintenance: Number.isFinite(maintNum) ? maintNum : undefined,
        deposit: Number.isFinite(depNum) ? depNum : undefined,
        claimedMetroMinutes: Number.isFinite(metroNum) ? metroNum : undefined,
      };
    });
  }

  return lines.slice(0, 15).map((line) => ({
    listingInput: line,
    workplace,
    city,
  }));
}
