import { NextResponse } from "next/server";
import { apiKeyManager } from "@/lib/apiKeyManager";
import { adminGuard, toAdminAuthResponse } from "@/lib/auth/adminGuard";

export async function GET(request: Request) {
  try {
    await adminGuard(request);

    await apiKeyManager.refreshAllLimits();
    const statuses = apiKeyManager.getKeysStatus();
    return NextResponse.json(statuses);
  } catch (error: any) {
    const authRes = toAdminAuthResponse(error);
    if (authRes) return authRes;
    console.error("Failed to fetch API key stats:", error);
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
