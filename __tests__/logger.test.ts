import { describe, it, expect, vi, beforeEach } from "vitest";
import { redactPII, redactString, logger } from "@/lib/logger";

describe("logger & PII redaction", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("redacts emails, phones, JWTs, and API keys from strings", () => {
    const input =
      "User jane.doe@example.com phone +1-555-234-5678 jwt eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U key gsk_abcdefghijklmnop1234";
    const redacted = redactString(input);

    expect(redacted).not.toContain("jane.doe@example.com");
    expect(redacted).not.toContain("555-234-5678");
    expect(redacted).not.toContain("eyJhbGciOi");
    expect(redacted).not.toContain("gsk_abcdefghijklmnop1234");
    expect(redacted).toContain("[REDACTED_EMAIL]");
    expect(redacted).toContain("[REDACTED_PHONE]");
    expect(redacted).toContain("[REDACTED_JWT]");
    expect(redacted).toContain("[REDACTED_KEY]");
  });

  it("redacts sensitive object keys recursively", () => {
    const result = redactPII({
      userId: "user_1",
      email: "a@b.com",
      rawText: "My full resume...",
      transcript: "Hello world",
      codeSubmission: "console.log(1)",
      nested: {
        authorization: "Bearer secret-token-123",
        safeField: "ok",
      },
    }) as Record<string, any>;

    expect(result.userId).toBe("user_1");
    expect(result.email).toBe("[REDACTED]");
    expect(result.rawText).toBe("[REDACTED]");
    expect(result.transcript).toBe("[REDACTED]");
    expect(result.codeSubmission).toBe("[REDACTED]");
    expect(result.nested.authorization).toBe("[REDACTED]");
    expect(result.nested.safeField).toBe("ok");
  });

  it("logger.error emits redacted output without leaking PII", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logger.error("Failed for user test@example.com", { phone: "+1 555 999 8888" });

    expect(spy).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(spy.mock.calls[0]);
    expect(logged).not.toContain("test@example.com");
    expect(logged).not.toContain("999 8888");
  });
});
