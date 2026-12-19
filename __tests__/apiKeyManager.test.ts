import { describe, it, expect, vi, beforeEach, beforeAll, afterAll, afterEach } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

const { mockStore } = vi.hoisted(() => ({
  mockStore: new Map<string, Record<string, number>>(),
}));

vi.mock("@/lib/redis", () => ({
  validateEnv: vi.fn(() => true),
  getKeyMetrics: vi.fn(async (key: string) => mockStore.get(key) ?? null),
  setKeyMetrics: vi.fn(async (key: string, metrics: Record<string, number>) => {
    const existing = mockStore.get(key) ?? {
      remainingTokens: 100000,
      remainingRequests: 1000,
      limitTokens: 100000,
      limitRequests: 1000,
      resetTokensAt: 0,
      resetRequestsAt: 0,
      blockedUntil: 0,
      remainingAudios: 100,
      limitAudios: 100,
      resetAudiosAt: 0,
    };
    mockStore.set(key, { ...existing, ...metrics });
  }),
  blockKey: vi.fn(async (key: string, durationSec: number) => {
    const existing = mockStore.get(key) ?? {};
    mockStore.set(key, {
      ...existing,
      blockedUntil: Date.now() + durationSec * 1000,
      remainingTokens: 0,
      remainingRequests: 0,
    });
  }),
  getAllKeysStatus: vi.fn(async () => []),
}));

const server = setupServer();

describe("apiKeyManager & fetchGroq failover", () => {
  beforeAll(() => {
    process.env.GROQ_API_KEY = "gsk_test_key_one_123456";
    process.env.GROQ_API_KEY_2 = "gsk_test_key_two_654321";
    server.listen({ onUnhandledRequest: "error" });
  });

  afterEach(() => {
    server.resetHandlers();
    mockStore.clear();
  });

  afterAll(() => {
    server.close();
  });

  beforeEach(() => {
    vi.resetModules();
  });

  it("selects the key with the highest remainingTokens and fails over on 429", async () => {
    mockStore.set("gsk_test_key_one_123456", {
      remainingTokens: 90000,
      remainingRequests: 500,
      limitTokens: 100000,
      limitRequests: 1000,
      resetTokensAt: 0,
      resetRequestsAt: 0,
      blockedUntil: 0,
      remainingAudios: 100,
      limitAudios: 100,
      resetAudiosAt: 0,
    });
    mockStore.set("gsk_test_key_two_654321", {
      remainingTokens: 50000,
      remainingRequests: 500,
      limitTokens: 100000,
      limitRequests: 1000,
      resetTokensAt: 0,
      resetRequestsAt: 0,
      blockedUntil: 0,
      remainingAudios: 100,
      limitAudios: 100,
      resetAudiosAt: 0,
    });

    const usedKeys: string[] = [];
    server.use(
      http.post("https://api.groq.com/openai/v1/chat/completions", ({ request }) => {
        const auth = request.headers.get("authorization") || "";
        usedKeys.push(auth);
        if (auth.includes("gsk_test_key_one_123456")) {
          return new HttpResponse("Rate limited", {
            status: 429,
            headers: { "retry-after": "60" },
          });
        }
        return HttpResponse.json(
          { ok: true },
          {
            status: 200,
            headers: {
              "x-ratelimit-remaining-tokens": "49000",
              "x-ratelimit-remaining-requests": "499",
            },
          }
        );
      })
    );

    const { fetchGroq } = await import("@/lib/apiKeyManager");
    const response = await fetchGroq("/chat/completions", {
      method: "POST",
      body: JSON.stringify({ messages: [] }),
    });

    expect(response.status).toBe(200);
    expect(usedKeys).toHaveLength(2);
    expect(usedKeys[0]).toContain("gsk_test_key_one_123456");
    expect(usedKeys[1]).toContain("gsk_test_key_two_654321");
    expect(mockStore.get("gsk_test_key_one_123456")?.blockedUntil).toBeGreaterThan(Date.now());
  });
});
