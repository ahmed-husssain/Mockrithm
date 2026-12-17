import { getAuth } from "firebase-admin/auth";
import { db } from "@/firebase/admin";
import { getAuthenticatedUserId } from "@/lib/actions/getAuthenticatedUserId";

export interface WithAuthOptions {
  requireFirebaseToken?: boolean;
  requireAdmin?: boolean;
  allowlist?: string[];
}

export interface AuthActionParams {
  userId: string;
  firebaseToken?: string;
}

/**
 * Wraps a server action with Clerk session ownership enforcement and optional
 * Firebase ID token / admin claim verification.
 */
export function withAuth<TParams extends AuthActionParams, TResult>(
  action: (params: TParams) => Promise<TResult>,
  options: WithAuthOptions = {}
) {
  const { requireFirebaseToken = false, requireAdmin = false, allowlist } = options;

  return async (params: TParams): Promise<TResult | { success: false; error: string }> => {
    try {
      const sessionUserId = await getAuthenticatedUserId();
      if (!sessionUserId) {
        return { success: false, error: "Unauthorized: no active session" };
      }

      if (sessionUserId !== params.userId && !allowlist?.includes(sessionUserId)) {
        return { success: false, error: "Forbidden: session user does not match requested userId." };
      }

      if (requireFirebaseToken) {
        const token = params.firebaseToken?.trim();
        if (!token) {
          return { success: false, error: "Forbidden: Firebase ID token required" };
        }

        const decoded = await getAuth().verifyIdToken(token);
        if (decoded.uid !== sessionUserId && !allowlist?.includes(sessionUserId)) {
          return { success: false, error: "Forbidden: Firebase token UID mismatch" };
        }

        if (requireAdmin && decoded.admin !== true && decoded.role !== "Admin") {
          return { success: false, error: "Forbidden: Admin custom claim required" };
        }

        if (decoded.admin === true && db) {
          await db.collection("users").doc(decoded.uid).set(
            { role: "Admin" },
            { merge: true }
          );
        }
      }

      return await action(params);
    } catch (error: any) {
      console.error("[withAuth] Auth check failed:", error?.message || error);
      return { success: false, error: error?.message || "Unauthorized" };
    }
  };
}
