import { NextResponse } from "next/server";
import { z, ZodSchema } from "zod";

export const meowChatSchema = z.object({
  model: z.string().min(1).max(120).optional(),
  stream: z.boolean().optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["system", "user", "assistant"]),
        content: z.string().max(32_000),
      })
    )
    .min(1, "At least one message is required"),
});

export const meowTtsSchema = z.object({
  text: z.string().trim().min(1, "Text is required").max(5000),
  voice: z.string().trim().min(1).max(80).optional(),
  language: z.string().trim().min(2).max(20).optional(),
});

export const meowSttSchema = z.object({
  model: z
    .enum(["whisper-large-v3-turbo", "whisper-large-v3"])
    .default("whisper-large-v3-turbo"),
  language: z.string().trim().min(2).max(20).default("en"),
});

export const interviewCreateSchema = z.object({
  type: z.string().trim().min(1, "Interview type is required").max(50),
  role: z.string().trim().min(1, "Role is required").max(120),
  level: z.string().trim().min(1, "Level is required").max(50),
  techstack: z.union([z.string().min(1).max(500), z.array(z.string()).min(1)]),
  amount: z.coerce.number().int().min(1).max(20).optional(),
  userid: z.string().trim().min(1, "userid is required").max(128),
  resumeText: z.string().max(50_000).optional(),
  jobDescription: z.string().max(20_000).optional(),
});

export const paymentInitSchema = z.object({
  plan: z.enum(["freemium", "premium", "pro"]).optional(),
  tier: z.enum(["freemium", "premium", "pro"]).optional(),
  billingInterval: z.enum(["monthly", "annual", "lifetime"]).optional().default("monthly"),
  amount: z.number().positive().max(100_000).optional(),
});

export const paymentSettingsSchema = z.object({
  provider: z.enum(["paddle", "stripe"]),
});

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Please provide a valid email address.").max(254),
  message: z
    .string()
    .trim()
    .min(5, "Message must be at least 5 characters long.")
    .max(5000),
});

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; response: NextResponse };

/**
 * Parses and validates a JSON request body against a Zod schema,
 * returning a formatted 400 NextResponse on failure.
 */
export async function validateRequest<T>(
  request: Request,
  schema: ZodSchema<T>
): Promise<ValidationResult<T>> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return {
      success: false,
      response: NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      ),
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    const fieldErrors = parsed.error.issues.map((issue) => ({
      path: issue.path.join(".") || "body",
      message: issue.message,
    }));
    return {
      success: false,
      response: NextResponse.json(
        { error: "Validation failed", details: fieldErrors },
        { status: 400 }
      ),
    };
  }

  return { success: true, data: parsed.data };
}

export function validatePayload<T>(
  payload: unknown,
  schema: ZodSchema<T>
): ValidationResult<T> {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors = parsed.error.issues.map((issue) => ({
      path: issue.path.join(".") || "body",
      message: issue.message,
    }));
    return {
      success: false,
      response: NextResponse.json(
        { error: "Validation failed", details: fieldErrors },
        { status: 400 }
      ),
    };
  }
  return { success: true, data: parsed.data };
}
