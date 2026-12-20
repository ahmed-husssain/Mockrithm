import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockClerkAuth, mockClerkCurrentUser, mockUserDocGet, mockUserDocSet } = vi.hoisted(() => ({
  mockClerkAuth: vi.fn(),
  mockClerkCurrentUser: vi.fn(),
  mockUserDocGet: vi.fn(),
  mockUserDocSet: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockClerkAuth,
  currentUser: mockClerkCurrentUser,
}));

vi.mock("@/firebase/admin", () => ({
  auth: {},
  db: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: mockUserDocGet,
        set: mockUserDocSet,
      })),
    })),
  },
}));

import { getCurrentUser, updateUserTier } from "@/lib/actions/auth.action";
import { assertOwnership } from "@/lib/actions/getAuthenticatedUserId";

describe("auth.action & assertOwnership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("assertOwnership throws when session is missing", async () => {
    mockClerkAuth.mockResolvedValue({ userId: null });
    await expect(assertOwnership("user_123")).rejects.toThrow("Forbidden");
  });

  it("assertOwnership throws when session userId does not match paramUserId", async () => {
    mockClerkAuth.mockResolvedValue({ userId: "user_abc" });
    await expect(assertOwnership("user_xyz")).rejects.toThrow("Forbidden");
  });

  it("assertOwnership resolves when session userId matches paramUserId", async () => {
    mockClerkAuth.mockResolvedValue({ userId: "user_123" });
    await expect(assertOwnership("user_123")).resolves.toBeUndefined();
  });

  it("getCurrentUser returns null when Clerk has no active userId", async () => {
    mockClerkAuth.mockResolvedValue({ userId: null });
    const user = await getCurrentUser();
    expect(user).toBeNull();
  });

  it("getCurrentUser returns serialized Firestore user when authenticated", async () => {
    mockClerkAuth.mockResolvedValue({ userId: "user_123" });
    mockClerkCurrentUser.mockResolvedValue(null);
    mockUserDocGet.mockResolvedValue({
      id: "user_123",
      exists: true,
      data: () => ({
        name: "Ahmed",
        email: "ahmed@example.com",
        role: "User",
        createdAt: { toDate: () => new Date("2026-01-01T00:00:00.000Z") },
      }),
    });

    const user = await getCurrentUser();
    expect(user).toMatchObject({
      id: "user_123",
      name: "Ahmed",
      email: "ahmed@example.com",
      role: "User",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
  });

  it("updateUserTier rejects paid tiers (premium/pro) without payment", async () => {
    mockClerkAuth.mockResolvedValue({ userId: "user_123" });
    const res = await updateUserTier("user_123", "pro");
    expect(res.success).toBe(false);
    expect(mockUserDocSet).not.toHaveBeenCalled();
  });
});
