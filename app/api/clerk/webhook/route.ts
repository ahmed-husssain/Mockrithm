import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { db } from "@/firebase/admin";
import crypto from "crypto";

const SVIX_TOLERANCE_SEC = 300; // 5 minutes

/**
 * Verifies Clerk Svix webhook signature (`svix-id`, `svix-timestamp`, `svix-signature`).
 */
function verifyClerkWebhook(req: Request, rawBody: string, secret: string): boolean {
  const svixId = req.headers.get("svix-id");
  const svixTimestamp = req.headers.get("svix-timestamp");
  const svixSignature = req.headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return false;
  }

  const tsNum = Number(svixTimestamp);
  if (Number.isNaN(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > SVIX_TOLERANCE_SEC) {
    return false;
  }

  const secretKey = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const keyBytes = Buffer.from(secretKey, "base64");
  const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
  const expectedSig = crypto
    .createHmac("sha256", keyBytes)
    .update(signedContent)
    .digest("base64");

  const signatures = svixSignature.split(" ");
  for (const entry of signatures) {
    const [version, sig] = entry.split(",");
    if (version === "v1" && sig) {
      const a = Buffer.from(sig, "utf8");
      const b = Buffer.from(expectedSig, "utf8");
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return true;
      }
    }
  }

  return false;
}

export async function POST(request: Request) {
  try {
    const secret = process.env.CLERK_WEBHOOK_SECRET;

    if (!secret) {
      console.error("[Clerk Webhook] CLERK_WEBHOOK_SECRET not configured");
      return NextResponse.json(
        { error: "Webhook secret not configured" },
        { status: 500 }
      );
    }

    const rawBody = await request.text();
    if (!verifyClerkWebhook(request, rawBody, secret)) {
      console.error("[Clerk Webhook] Invalid signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const body = JSON.parse(rawBody);
    const { type, data } = body;

    if (!type || !data?.id) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    if (!db) {
      return NextResponse.json(
        { error: "Firebase Admin is not initialized" },
        { status: 500 }
      );
    }

    const userId = String(data.id);
    const email = data.email_addresses?.[0]?.email_address || "";
    const fullName =
      data.full_name ||
      [data.first_name, data.last_name].filter(Boolean).join(" ") ||
      "";
    const role = data.public_metadata?.role || data.custom_fields?.role || "User";

    // Sync user to Firestore
    await db.collection("users").doc(userId).set(
      {
        clerkUserId: userId,
        email,
        fullName,
        role,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    // Handle Firebase Auth custom claims (best-effort if user exists in Firebase Auth)
    try {
      if (type === "user.created" || type === "user.updated") {
        const customClaims: Record<string, boolean> = {};
        if (String(role).toLowerCase() === "admin") {
          customClaims.admin = true;
        }
        await getAuth().setCustomUserClaims(userId, customClaims);
      } else if (type === "user.deleted") {
        await getAuth().setCustomUserClaims(userId, {});
      }
    } catch (claimsErr: any) {
      console.warn("[Clerk Webhook] Could not sync Firebase custom claims:", claimsErr.message);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("[Clerk Webhook] Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");
  const token = searchParams.get("token");

  if (mode === "use_token" && token) {
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ status: "clerk-webhook-endpoint" });
}
