export interface ModerationResult {
  allowed: boolean;
  sanitizedText: string;
  redactedItems: string[];
  blockReason?: string;
}

const BLOCKED_TERMS = /\b(kill|murder|rape|bomb|terrorist)\b/i;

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
      blockReason: "Submission contains prohibited violent/threatening language.",
    };
  }

  let text = trimmed;
  const redactedItems: string[] = [];

  // Redact Indian phone numbers
  const phonePattern = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/g;
  if (phonePattern.test(text)) {
    text = text.replace(phonePattern, "[redacted phone]");
    redactedItems.push("phone number");
  }

  // Redact email addresses
  const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  if (emailPattern.test(text)) {
    text = text.replace(emailPattern, "[redacted email]");
    redactedItems.push("email");
  }

  // Redact named individuals (focus reviews on society/building, not personal defamation)
  const namedPersonPattern =
    /\b(?:Mr\.?|Mrs\.?|Ms\.?|Shri|Owner|Landlord|Broker|Agent)\s+[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?\b/g;
  if (namedPersonPattern.test(text)) {
    text = text.replace(namedPersonPattern, "[named individual redacted]");
    redactedItems.push("personal name");
  }

  return {
    allowed: true,
    sanitizedText: text,
    redactedItems,
  };
}
