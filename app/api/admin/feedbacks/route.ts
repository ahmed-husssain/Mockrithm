import { db } from "@/firebase/admin";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/actions/auth.action";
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
      console.error("[admin/feedbacks] Invalid Firebase token:", err.message);
    }
  }

  try {
    const user = await getCurrentUser();
    if (!user || user.role?.toLowerCase() !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const querySnapshot = await db.collection("interviewsfeedback").get();
    const feedbacks = querySnapshot.docs.map((doc: any) => ({
      id: doc.id,
      ...doc.data(),
    }));
    return NextResponse.json(feedbacks);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch feedbacks" }, { status: 500 });
  }
}
