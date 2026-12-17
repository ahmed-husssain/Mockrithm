import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { db } from "@/firebase/admin";
import { NextRequest } from "next/server";

// Verify webhook signature from Clerk
function verifyWebhookSignature(req: NextRequest, secret: string): boolean {
  const signature = req.headers.get("clerk-webhook-signature") || "";
  const timestamp = req.headers.get("clerk-webhook-timestamp") || "";

  // Construct the payload string for verification
  const url = new URL(req.url);
  const path = url.pathname;
  const body = req.text?.() || "";

  // Clerk uses HMAC SHA256 signature
  const crypto = require("crypto");
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(`${timestamp}.${path}`);
  hmac.update(body);
  const expectedSignature = hmac.digest("hex");

  const signatureParts = signature.split(",");
  for (const part of signatureParts) {
    const [key, value] = part.split("=");
    if (key.trim() === "t" && value === expectedSignature) {
      return true;
    }
  }
  return false;
}

export async function POST(request: Request) {
  try {
    const req = request.nextRequest || request;
    const secret = process.env.CLERK_WEBHOOK_SECRET;

    if (!secret) {
      console.error("[Clerk Webhook] CLERK_WEBHOOK_SECRET not configured");
      return NextResponse.json(
        { error: "Webhook secret not configured" },
        { status: 500 }
      );
    }

    if (!verifyWebhookSignature(req, secret)) {
      console.error("[Clerk Webhook] Invalid signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const body = await req.json();
    const { type, data } = body;

    if (!type || !data?.id) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const userId = data.id;
    const email = data.email_addresses?.[0]?.email_address || "";
    const fullName = data.full_name || "";
    const role = data.custom_fields?.role || "User";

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

    // Handle Firebase Auth custom claims
    if (type === "user.created" || type === "user.updated") {
      const customClaims = {};

      if (role === "Admin") {
        customClaims.admin = true;
      }

      // Set/revoke claims
      await getAuth().setCustomUserClaims(userId, customClaims);
    } else if (type === "user.deleted") {
      // Revoke custom claims on deletion
      await getAuth().setCustomUserClaims(userId, {});
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("[Clerk Webhook] Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Also handle GET for webhook verification (Clerk sends challenge)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");
  const token = searchParams.get("token");

  // Clerk verification challenge
  if (mode === "use_token" && token) {
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ status: "clerk-webhook-endpoint" });
}