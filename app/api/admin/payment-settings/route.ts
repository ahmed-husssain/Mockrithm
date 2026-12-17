import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/actions/auth.action";
import { db } from "@/firebase/admin";
import { getAuth } from "firebase-admin/auth";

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
      console.error("[admin/payment-settings] Invalid Firebase token:", err.message);
    }
  }

  try {
    const user = await getCurrentUser();
    if (!user || user.role?.toLowerCase() !== "admin") {
      return NextResponse.json({ error: "Access Denied: Admin role required." }, { status: 403 });
    }

    const docRef = await db.collection("system_settings").doc("payment").get();
    const provider = docRef.exists ? (docRef.data()?.provider || "paddle") : (process.env.PAYMENT_PROVIDER || "paddle");

    return NextResponse.json({ provider });
  } catch (error: any) {
    console.error("Error fetching payment settings:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role?.toLowerCase() !== "admin") {
      return NextResponse.json({ error: "Access Denied: Admin role required." }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const provider = body.provider === "stripe" ? "stripe" : "paddle";

    await db.collection("system_settings").doc("payment").set(
      {
        provider: provider,
        updatedAt: new Date(),
        updatedBy: user.email || user.id,
      },
      { merge: true }
    );

    console.log(`[Admin] Payment Gateway switched to ${provider} by ${user.email}`);

    return NextResponse.json({ success: true, provider });
  } catch (error: any) {
    console.error("Error updating payment settings:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
