export interface ModerationResult {
  allowed: boolean;
  sanitizedText: string;
  redactedItems: string[];
  blockReason?: string;
}

const BLOCKED_TERMS =
  /\b(?:kill\s+(?:you|him|her|them|me|myself|someone|people|family|owner|broker|tenant)|murder|rape|bomb\s+(?:threat|place)|terrorist|chutiya|madarchod|behenchod)\b/i;

const NON_NAME_NEXT_WORDS = new Set([
  "refused",
  "denied",
  "took",
  "kept",
  "said",
  "asked",
  "left",
  "was",
  "were",
  "is",
  "are",
  "has",
  "have",
  "had",
  "did",
  "does",
  "will",
  "would",
  "charged",
  "blocked",
  "delayed",
  "returned",
  "deducted",
  "ignored",
  "always",
  "never",
  "often",
  "not",
  "agreed",
]);

export function moderateTenantNote(rawComment: string): ModerationResult {
  const trimmed = rawComment.trim();
  if (trimmed.length < 10) {
    return {
      allowed: false,
      sanitizedText: trimmed,
      redactedItems: [],
      blockReason: "Please share at least 10 characters describing the building/society issue.",
    };
  }

  if (BLOCKED_TERMS.test(trimmed)) {
    return {
      allowed: false,
      sanitizedText: trimmed,
      redactedItems: [],
      blockReason: "Submission contains prohibited violent/threatening or abusive language.",
    };
  }

  let text = trimmed;
  const redactedItems: string[] = [];

  // Redact Indian mobile/landline numbers across common separator styles (9876543210, 9876-543-210, +91 98765 43210)
  const phonePattern = /(?:\+91[\s-]?)?[6-9]\d{2,4}(?:[\s-]?\d{3,5}){1,2}\b/g;
  if (phonePattern.test(text)) {
    text = text.replace(phonePattern, (full) => {
      const digits = full.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 12 ? "[redacted phone]" : full;
    });
    if (text.includes("[redacted phone]")) {
      redactedItems.push("phone number");
    }
  }

  // Redact email addresses
  const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  if (emailPattern.test(text)) {
    text = text.replace(emailPattern, "[redacted email]");
    redactedItems.push("email");
  }

  // Redact named individuals + defamatory personal attacks while leaving phrases like "Owner refused" intact
  const namedPersonPattern =
    /\b(?:Mr\.?|Mrs\.?|Ms\.?|Shri|Owner|Landlord|Broker|Agent)\s+([a-z]{2,})(?:\s+([a-z]{2,}))?\b/gi;
  text = text.replace(namedPersonPattern, (full, first: string, second?: string) => {
    const roleMatch = /^(mr\.?|mrs\.?|ms\.?|shri|owner|landlord|broker|agent)/i.exec(full);
    const role = roleMatch?.[1] || "";
    if (NON_NAME_NEXT_WORDS.has(first.toLowerCase())) {
      return full;
    }
    // Redact title prefixes (Mr./Mrs.) or lowercase names followed by defamatory/role context, or Capitalized names
    const isTitle = /^(mr|mrs|ms|shri)\.?$/i.test(role);
    const looksCapitalized = /^[A-Z]/.test(first);
    const hasDefamationOrPair =
      Boolean(second && !NON_NAME_NEXT_WORDS.has(second.toLowerCase())) ||
      /\b(?:cheat|thief|fraud|scammer|liar)\b/i.test(text);
    if (isTitle || looksCapitalized || hasDefamationOrPair) {
      if (!redactedItems.includes("personal name")) redactedItems.push("personal name");
      return `${role} [redacted]`;
    }
    return full;
  });

  if (/\b(?:cheat|thief|fraudster|scammer)\b/i.test(text) && !redactedItems.includes("personal accusation redacted")) {
    text = text.replace(/\b(?:cheat|thief|fraudster|scammer)\b/gi, "[disputed claim]");
    redactedItems.push("personal accusation");
  }

  return {
    allowed: true,
    sanitizedText: text,
    redactedItems,
  };
}
