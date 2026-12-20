import { NextResponse } from "next/server";
import { db } from "@/firebase/admin";
import crypto from "crypto";
import { logger } from "@/lib/logger";

export async function POST(request: Request) {
  const webhookSecret = process.env.PADDLE_WEBHOOK_SECRET_KEY;

  try {
    const rawBody = await request.text();
    const signatureHeader = request.headers.get("paddle-signature") || "";

    if (!webhookSecret) {
      logger.error("[Paddle Webhook] PADDLE_WEBHOOK_SECRET_KEY is not configured");
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
    }

    if (!signatureHeader) {
      logger.error("[Paddle Webhook] Missing paddle-signature header");
      return NextResponse.json({ error: "Missing signature" }, { status: 401 });
    }

    const parts = signatureHeader.split(";").reduce((acc, part) => {
      const [k, v] = part.split("=");
      if (k && v) acc[k.trim()] = v.trim();
      return acc;
    }, {} as Record<string, string>);

    const ts = parts["ts"];
    const h1 = parts["h1"];

    if (!ts || !h1) {
      logger.error("[Paddle Webhook] Malformed paddle-signature header");
      return NextResponse.json({ error: "Invalid signature format" }, { status: 401 });
    }

    const tsNum = Number(ts);
    if (Number.isNaN(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
      logger.error("[Paddle Webhook] Signature timestamp expired or invalid");
      return NextResponse.json({ error: "Expired signature" }, { status: 401 });
    }

    const hmac = crypto.createHmac("sha256", webhookSecret);
    hmac.update(`${ts}:${rawBody}`);
    const expectedH1 = hmac.digest("hex");

    const expectedBuf = Buffer.from(expectedH1, "utf8");
    const actualBuf = Buffer.from(h1, "utf8");
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      logger.error("[Paddle Webhook] Signature verification failed");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    // Dynamic IP Allowlist Check from https://api.paddle.com/ips
    const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
    if (clientIp) {
      try {
        const paddleEnv = process.env.PADDLE_ENV || "sandbox";
        const ipBase = paddleEnv === "sandbox" ? "https://sandbox-api.paddle.com" : "https://api.paddle.com";
        const ipRes = await fetch(`${ipBase}/ips`, { next: { revalidate: 86400 } });
        if (ipRes.ok) {
          const ipData = await ipRes.json();
          const cidrs: string[] = ipData.data?.ipv4_cidrs || [];
          if (cidrs.length > 0) {
            const allowedIps = cidrs.map((c) => c.split("/")[0]);
            if (!allowedIps.includes(clientIp)) {
              console.warn(`[Paddle Webhook Warning] Webhook call from IP ${clientIp} not in official Paddle IP list.`);
            }
          }
        }
      } catch (e) {
        console.error("[Paddle Webhook] Warning: Failed to fetch Paddle IPs for verification:", e);
      }
    }

    const payload = JSON.parse(rawBody || "{}");
    const eventType = payload.event_type || payload.type || "";
    const data = payload.data || {};

    logger.info(`[Paddle Webhook] Received event: ${eventType}`);

    // Handle completed transactions or subscriptions
    if (
      eventType === "transaction.completed" ||
      eventType === "subscription.created" ||
      eventType === "subscription.updated" ||
      eventType === "payment_succeeded"
    ) {
      const customData = data.custom_data || {};
      const userId = customData.userId || data.user_id;

      if (!userId) {
        console.error("[Paddle Webhook] Missing userId in custom_data:", data.id);
        return NextResponse.json({ received: true, warning: "Missing userId in custom_data" });
      }

      const plan = customData.plan || "premium";
      const billingInterval = customData.billingInterval || "monthly";

      logger.info(`[Paddle Webhook] Provisioning ${plan} for user: ${userId}, Transaction ID: ${data.id}`);

      // Perform secure backend Firestore update
      await db.collection("users").doc(userId).set(
        {
          tier: plan,
          billingInterval: billingInterval,
          premiumUpdatedAt: new Date(),
          subscriptionUpdatedAt: new Date(),
          subscriptionStatus: "active",
          paddleTransactionId: data.id || "N/A",
          paddleCustomerId: data.customer_id || "N/A",
          paddleSubscriptionId: data.subscription_id || data.id || "N/A",
        },
        { merge: true }
      );
    } else if (eventType === "subscription.canceled") {
      const customData = data.custom_data || {};
      const userId = customData.userId || data.user_id;

      if (userId) {
        console.log(`[Paddle Webhook] Revoking access for canceled subscription of user: ${userId}`);
        await db.collection("users").doc(userId).set(
          {
            tier: "free",
            subscriptionStatus: "canceled",
            subscriptionCanceledAt: new Date(),
          },
          { merge: true }
        );
      }
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error("[Paddle Webhook] Endpoint error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
