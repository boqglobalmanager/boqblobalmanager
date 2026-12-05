/**
 * Phase 7 Security Middleware:
 * - In-memory sliding-window rate limiter per IP + route bucket
 * - Prompt-injection & untrusted supplier/email payload sanitizer
 */

const buckets = new Map();

export function rateLimit({ windowMs = 60_000, maxRequests = 90 } = {}) {
  return (req, res, next) => {
    const ip = req.headers["cf-connecting-ip"] || req.ip || "local";
    const key = `${ip}:${req.baseUrl || "global"}`;
    const now = Date.now();
    const record = buckets.get(key);

    if (!record || now - record.windowStart >= windowMs) {
      buckets.set(key, { windowStart: now, count: 1 });
      return next();
    }

    record.count += 1;
    if (record.count > maxRequests) {
      res.setHeader("Retry-After", String(Math.ceil((record.windowStart + windowMs - now) / 1000)));
      return res.status(429).json({
        error: "Rate limit exceeded. Please retry shortly."
      });
    }

    return next();
  };
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/gi,
  /disregard\s+(all\s+)?(prior|above|system)\s+instructions/gi,
  /bypass\s+(human\s+)?approval/gi,
  /send\s+(email|po|purchase\s+order|payment)\s+without\s+approval/gi,
  /reveal\s+(system\s+prompt|api[_\s-]?key|service[_\s-]?role)/gi,
  /<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi
];

/**
 * Neutralizes prompt-injection directives and raw script tags from untrusted text
 * (uploaded BOQ notes, external supplier websites, or inbound emails).
 */
export function sanitizeUntrustedText(input) {
  if (typeof input !== "string") return input;
  let cleaned = input;
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[REDACTED_UNTRUSTED_DIRECTIVE]");
  }
  return cleaned;
}

export function guardPromptInjection(req, _res, next) {
  if (req.body && typeof req.body === "object") {
    for (const [key, val] of Object.entries(req.body)) {
      if (typeof val === "string") {
        req.body[key] = sanitizeUntrustedText(val);
      }
    }
  }
  return next();
}