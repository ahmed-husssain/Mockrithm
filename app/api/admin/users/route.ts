import { db } from "@/firebase/admin";
import { NextResponse } from "next/server";
import { adminGuard, toAdminAuthResponse } from "@/lib/auth/adminGuard";

export async function GET(request: Request) {
  try {
    await adminGuard(request);

    const querySnapshot = await db.collection("users").get();
    const users = querySnapshot.docs.map((doc: any) => ({
      id: doc.id,
      ...doc.data(),
      // Serialize Firestore Timestamps to ISO strings
      createdAt: doc.data().createdAt?.toDate
        ? doc.data().createdAt.toDate().toISOString()
        : doc.data().createdAt ?? null,
    }));
    return NextResponse.json(users);
  } catch (error) {
    const authRes = toAdminAuthResponse(error);
    if (authRes) return authRes;
    console.error("Failed to fetch users:", error);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}
