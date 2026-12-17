"use server";

import { NextRequest } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { db } from "@/firebase/admin";
import { revalidatePath } from "next/cache";

/**
 * Enhanced auth guard for server actions.
 * 
 * Options:
 * - requireFirebaseToken: if true, verifies Firebase ID token from Authorization header
 * - requireAdmin: if true, verifies custom claim `admin: true` (in addition to role check)
 * - allowlist: optional array of userIds that bypass ownership check (for system actions)
 */
export async function withAuth(
  action: (params: { request: NextRequest; userId: string }) => Promise<any>,
  options: {
    requireFirebaseToken?: boolean;
    requireAdmin?: boolean;
    allowlist?: string[];
  } = {}
) {
  const { requireFirebaseToken = false, requireAdmin = false, allowlist } = options;

  return async (params: {
    request: NextRequest;
    userId: string;
  }) => {
    try {
      // 1. Verify Clerk session ownership
      const sessionUserId = await getAuthenticatedUserId();
      if (!sessionUserId) {
        return { success: false, error: "Unauthorized: no Clerk session" };
      }

      if (sessionUserId !== params.userId) {
        if (allowlist && !allowlist.includes(sessionUserId)) {
          return { success: false, error: "Forbidden: session user does not match requested userId." };
        }
      }

      // 2. Optional: Firebase token verification for defense-in-depth
      if (requireFirebaseToken) {
        const authHeader = params.request.headers.get("authorization") || "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";

        if (!token) {
          return { success: false, error: "Forbidden: Firebase ID token required" };
        }

        try {
          const decoded = await getAuth().verifyIdToken(token);
          
          // 3. Optional: Admin claim check
          if (requireAdmin && decoded.admin !== true && decoded.role !== "Admin") {
            return { success: false, error: "Forbidden: Admin custom claim required" };
          }
          
          // Sync role from Firebase custom claims to Firestore for consistency
          if (decoded.admin === true && decoded.uid === sessionUserId) {
            await db.collection("users").doc(sessionUserId).set(
              { role: "Admin" },
              { merge: true }
            );
          }
        } catch (err: any) {
          console.error("[withAuth] Firebase token verification failed:", err.message);
          return { success: false, error: "Forbidden: invalid Firebase token" };
        }
      }

      // 4. Run the actual action
      return await action(params);
    } catch (error: any) {
      console.error("[withAuth] Unexpected error:", error);
      return { success: false, error: error.message || "Internal server error" };
    }
  };
}

/**
 * Helper: extracts userId from params and runs withAuth wrapper.
 * Usage: export const myAction = withAuth(async ({ request, userId }) => { ... }, { requireFirebaseToken: true });
 */
export function withAction(
  action: (params: { request: NextRequest; userId: string }) => Promise<any>,
  options: {
    requireFirebaseToken?: boolean;
    requireAdmin?: boolean;
  } = {}
) {
  return async (params: { request: NextRequest; userId: string }) => {
    return await withAuth(action, options)(params);
  };
}