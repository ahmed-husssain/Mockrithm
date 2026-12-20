import { describe, it, expect } from "vitest";
import {
  validateRequest,
  meowChatSchema,
  meowTtsSchema,
  contactSchema,
  paymentSettingsSchema,
} from "@/lib/validation/schemas";

describe("Zod request validation", () => {
  it("returns 400 on malformed JSON", async () => {
    const req = new Request("http://localhost/api/contact", {
      method: "POST",
      body: "{bad json",
    });
    const res = await validateRequest(req, contactSchema);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.response.status).toBe(400);
    }
  });

  it("returns 400 with field details when contact payload is invalid", async () => {
    const req = new Request("http://localhost/api/contact", {
      method: "POST",
      body: JSON.stringify({ name: "", email: "not-an-email", message: "hi" }),
    });
    const res = await validateRequest(req, contactSchema);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.response.status).toBe(400);
      const body = await res.response.json();
      expect(body.error).toBe("Validation failed");
      expect(body.details.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("validates meowChatSchema and meowTtsSchema payloads", async () => {
    const chatReq = new Request("http://localhost/api/meow/chat", {
      method: "POST",
      body: JSON.stringify({
        messages: [{ role: "user", content: "Hello" }],
        stream: true,
      }),
    });
    const chatRes = await validateRequest(chatReq, meowChatSchema);
    expect(chatRes.success).toBe(true);

    const ttsReq = new Request("http://localhost/api/meow/tts", {
      method: "POST",
      body: JSON.stringify({ text: "" }),
    });
    const ttsRes = await validateRequest(ttsReq, meowTtsSchema);
    expect(ttsRes.success).toBe(false);
  });

  it("rejects invalid payment provider in paymentSettingsSchema", async () => {
    const req = new Request("http://localhost/api/admin/payment-settings", {
      method: "POST",
      body: JSON.stringify({ provider: "bitcoin" }),
    });
    const res = await validateRequest(req, paymentSettingsSchema);
    expect(res.success).toBe(false);
  });
});
