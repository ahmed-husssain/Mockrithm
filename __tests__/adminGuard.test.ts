import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockVerifyIdToken, mockGetCurrentUser, mockUserDocGet, mockUsersGet } = vi.hoisted(() => ({
  mockVerifyIdToken: vi.fn(),
  mockGetCurrentUser: vi.fn(),
  mockUserDocGet: vi.fn(),
  mockUsersGet: vi.fn(),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: vi.fn(() => ({
    verifyIdToken: mockVerifyIdToken,
  })),
}));

vi.mock("@/firebase/admin", () => ({
  db: {
    collection: vi.fn((name: string) => {
      if (name === "users") {
        return {
          doc: vi.fn(() => ({ get: mockUserDocGet })),
          get: mockUsersGet,
        };
      }
      return { get: vi.fn() };
    }),
  },
}));

vi.mock("@/lib/actions/auth.action", () => ({
  getCurrentUser: mockGetCurrentUser,
}));

import { adminGuard, AdminAuthError } from "@/lib/auth/adminGuard";
import { GET as getUsersRoute } from "@/app/api/admin/users/route";

describe("adminGuard & /api/admin/users", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests with 401", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const req = new Request("http://localhost/api/admin/users");

    await expect(adminGuard(req)).rejects.toThrow(AdminAuthError);
    const res = await getUsersRoute(req);
    expect(res.status).toBe(401);
  });

  it("rejects invalid Firebase Bearer token with 401", async () => {
    mockVerifyIdToken.mockRejectedValue(new Error("Invalid token"));
    const req = new Request("http://localhost/api/admin/users", {
      headers: { Authorization: "Bearer bad-token" },
    });

    const res = await getUsersRoute(req);
    expect(res.status).toBe(401);
  });

  it("rejects non-admin Firebase token with 403", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1", email: "u1@example.com", admin: false });
    mockUserDocGet.mockResolvedValue({ exists: true, data: () => ({ role: "User" }) });

    const req = new Request("http://localhost/api/admin/users", {
      headers: { Authorization: "Bearer valid-user-token" },
    });

    const res = await getUsersRoute(req);
    expect(res.status).toBe(403);
  });

  it("allows Firebase token with admin: true custom claim", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "admin_1", email: "admin@example.com", admin: true });
    mockUsersGet.mockResolvedValue({
      docs: [{ id: "u1", data: () => ({ name: "User 1" }) }],
    });

    const req = new Request("http://localhost/api/admin/users", {
      headers: { Authorization: "Bearer admin-token" },
    });

    const res = await getUsersRoute(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toHaveLength(1);
    expect(json[0].id).toBe("u1");
  });

  it("allows Clerk session fallback when Firestore role is Admin", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "clerk_admin", email: "a@b.com", role: "Admin" });
    const req = new Request("http://localhost/api/admin/users");

    const ctx = await adminGuard(req);
    expect(ctx).toEqual({
      uid: "clerk_admin",
      email: "a@b.com",
      role: "Admin",
      isAdmin: true,
    });
  });
});
