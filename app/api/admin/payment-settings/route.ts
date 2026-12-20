import { NextResponse } from "next/server";
import { db } from "@/firebase/admin";
import { adminGuard, toAdminAuthResponse } from "@/lib/auth/adminGuard";
import { validateRequest, paymentSettingsSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  try {
    await adminGuard(request);

    const docRef = await db.collection("system_settings").doc("payment").get();
    const provider = docRef.exists ? (docRef.data()?.provider || "paddle") : (process.env.PAYMENT_PROVIDER || "paddle");

    return NextResponse.json({ provider });
  } catch (error: any) {
    const authRes = toAdminAuthResponse(error);
    if (authRes) return authRes;
    console.error("Error fetching payment settings:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const admin = await adminGuard(request);

    const validated = await validateRequest(request, paymentSettingsSchema);
    if (!validated.success) return validated.response;
    const { provider } = validated.data;

    await db.collection("system_settings").doc("payment").set(
      {
        provider: provider,
        updatedAt: new Date(),
        updatedBy: admin.email || admin.uid,
      },
      { merge: true }
    );

    console.log(`[Admin] Payment Gateway switched to ${provider} by ${admin.email || admin.uid}`);

    return NextResponse.json({ success: true, provider });
  } catch (error: any) {
    const authRes = toAdminAuthResponse(error);
    if (authRes) return authRes;
    console.error("Error updating payment settings:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
