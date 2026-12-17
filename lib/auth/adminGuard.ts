import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { db } from "@/firebase/admin";
import { getCurrentUser } from "@/lib/actions/auth.action";

export interface AdminContext {
  uid: string;
  email: string | null;
  role: string;
  isAdmin: true;
}

export class AdminAuthError extends Error {
  status: 401 | 403;

  constructor(message: string, status: 401 | 403) {
    super(message);
    this.name = "AdminAuthError";
    this.status = status;
  }
}

/**
 * Verifies admin access via Firebase ID token (Bearer) or falls back to
 * Clerk session + Firestore role check for backward compatibility.
 */
export async function adminGuard(request: Request): Promise<AdminContext> {
  const authHeader = request.headers.get("authorization") || "";
  const firebaseToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (firebaseToken) {
    let decoded;
    try {
      decoded = await getAuth().verifyIdToken(firebaseToken);
    } catch {
      throw new AdminAuthError("Unauthorized: invalid Firebase ID token", 401);
    }

    let isAdmin = decoded.admin === true;
    let role = isAdmin ? "Admin" : "User";

    if (!isAdmin && db) {
      const userDoc = await db.collection("users").doc(decoded.uid).get();
      const firestoreRole = userDoc.exists ? String(userDoc.data()?.role || "") : "";
      if (firestoreRole.toLowerCase() === "admin") {
        isAdmin = true;
        role = firestoreRole;
      }
    }

    if (!isAdmin) {
      throw new AdminAuthError("Forbidden: admin privileges required", 403);
    }

    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      role,
      isAdmin: true,
    };
  }

  // Fallback to Clerk session + Firestore role for browser-based admin requests
  const user = await getCurrentUser();
  if (!user) {
    throw new AdminAuthError("Unauthorized: authentication required", 401);
  }

  if (user.role?.toLowerCase() !== "admin") {
    throw new AdminAuthError("Forbidden: admin role required", 403);
  }

  return {
    uid: user.id,
    email: user.email ?? null,
    role: user.role || "Admin",
    isAdmin: true,
  };
}

/** Converts AdminAuthError into a JSON NextResponse, or returns null for other errors. */
export function toAdminAuthResponse(error: unknown): NextResponse | null {
  if (error instanceof AdminAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  return null;
}
