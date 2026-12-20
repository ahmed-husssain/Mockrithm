import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { validateRequest, contactSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const validated = await validateRequest(req, contactSchema);
    if (!validated.success) return validated.response;
    const { name, email, message } = validated.data;

    logger.info("[Contact Submission] Received contact form submission");

    return NextResponse.json(
      {
        success: true,
        message: "Message received successfully. Our team will get back to you shortly.",
      },
      { status: 200 }
    );
  } catch (error) {
    logger.error("[Contact API Error]:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while processing your message." },
      { status: 500 }
    );
  }
}
