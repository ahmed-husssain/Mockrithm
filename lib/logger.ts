type LogLevel = "info" | "warn" | "error";

const SENSITIVE_KEYS = new Set([
  "email",
  "phone",
  "phonenumber",
  "rawtext",
  "resumetext",
  "resume",
  "code",
  "codesubmission",
  "transcript",
  "transcripts",
  "password",
  "token",
  "firebasetoken",
  "idtoken",
  "secret",
  "apikey",
  "authorization",
  "cookie",
]);

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g;
const API_KEY_RE = /\b(?:gsk_[A-Za-z0-9]{16,}|sk_(?:live|test)_[A-Za-z0-9]{16,}|pk_(?:live|test)_[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|whsec_[A-Za-z0-9+/=]{16,})\b/g;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{4}\b/g;

export function redactString(input: string): string {
  return input
    .replace(JWT_RE, "[REDACTED_JWT]")
    .replace(BEARER_RE, "Bearer [REDACTED_TOKEN]")
    .replace(API_KEY_RE, "[REDACTED_KEY]")
    .replace(EMAIL_RE, "[REDACTED_EMAIL]")
    .replace(PHONE_RE, "[REDACTED_PHONE]");
}

export function redactPII(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;

  if (typeof value === "string") {
    return redactString(value);
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message || ""),
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactPII(item, depth + 1));
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactPII(v, depth + 1);
      }
    }
    return out;
  }

  return value;
}

function emit(level: LogLevel, message: string, data?: unknown) {
  const safeMessage = redactString(message);
  const safeData = data !== undefined ? redactPII(data) : undefined;

  const isProd = typeof process !== "undefined" && process.env?.NODE_ENV === "production";
  const writer =
    level === "error" ? console.error : level === "warn" ? console.warn : console.log;

  if (isProd) {
    const payload = JSON.stringify({
      level,
      timestamp: new Date().toISOString(),
      message: safeMessage,
      ...(safeData !== undefined ? { data: safeData } : {}),
    });
    writer(payload);
  } else if (safeData !== undefined) {
    writer(`[${level.toUpperCase()}] ${safeMessage}`, safeData);
  } else {
    writer(`[${level.toUpperCase()}] ${safeMessage}`);
  }
}

export const logger = {
  info(message: string, data?: unknown) {
    emit("info", message, data);
  },
  warn(message: string, data?: unknown) {
    emit("warn", message, data);
  },
  error(message: string, data?: unknown) {
    emit("error", message, data);
  },
};
