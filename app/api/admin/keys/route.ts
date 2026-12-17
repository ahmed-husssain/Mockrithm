import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/actions/auth.action";
import { db } from "@/firebase/admin";
import { getAuth } from "firebase-admin/auth";
import { apiKeyManager } from "@/lib/apiKeyManager";

export async function GET(request: Request) {
  // 1. Verify Firebase ID token from Authorization header
  const authHeader = request.headers.get("authorization") || "";
  const firebaseToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (firebaseToken) {
    try {
      const decoded = await getAuth().verifyIdToken(firebaseToken);
      // Sync role from Firebase custom claims
      if (decoded.admin === true) {
        await db.collection("users").doc(decoded.uid).set(
          { role: "Admin" },
          { merge: true }
        );
      }
    } catch (err: any) {
      console.error("[admin/keys] Invalid Firebase token:", err.message);
    }
  }

  try {
    const user = await getCurrentUser();
    const isAdmin = user && user.role?.toLowerCase() === "admin";

    if (!user || !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await apiKeyManager.refreshAllLimits();
    const statuses = apiKeyManager.getKeysStatus();
    return NextResponse.json(statuses);
  } catch (error: any) {
    console.error("Failed to fetch API key stats:", error);
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
