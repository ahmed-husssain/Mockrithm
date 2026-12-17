import { db } from "@/firebase/admin";
import { NextResponse } from "next/server";
import { adminGuard, toAdminAuthResponse } from "@/lib/auth/adminGuard";

export async function GET(request: Request) {
  try {
    await adminGuard(request);

    const querySnapshot = await db.collection("interviewsfeedback").get();
    const feedbacks = querySnapshot.docs.map((doc: any) => ({
      id: doc.id,
      ...doc.data(),
    }));
    return NextResponse.json(feedbacks);
  } catch (error) {
    const authRes = toAdminAuthResponse(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: "Failed to fetch feedbacks" }, { status: 500 });
  }
}
