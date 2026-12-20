import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/actions/auth.action";
import { db } from "@/firebase/admin";
import { getAuth } from "firebase-admin/auth";
import { fetchGroq } from "@/lib/apiKeyManager";
import { validatePayload, meowSttSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  // 1. Verify Firebase ID token from Authorization header (defense-in-depth)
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
      console.error("[meow/stt] Invalid Firebase token:", err.message);
    }
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as Blob | null;
    const validated = validatePayload(
      {
        model: formData.get("model") || undefined,
        language: formData.get("language") || undefined,
      },
      meowSttSchema
    );
    if (!validated.success) return validated.response;
    const model = validated.data.model || "whisper-large-v3-turbo";
    const language = validated.data.language || "en";

    const userTier = String((user as any).tier || "freemium").toLowerCase();
    if (userTier === "freemium") {
      return NextResponse.json(
        { error: "Whisper STT requires a Premium or Pro plan." },
        { status: 403 }
      );
    }
    if (model === "whisper-large-v3" && userTier !== "pro") {
      return NextResponse.json(
        { error: "Whisper Large V3 requires a Pro plan." },
        { status: 403 }
      );
    }

    if (!file) {
      return NextResponse.json({ error: "Audio file is required" }, { status: 400 });
    }

    // Forward form data to Groq
    const groqFormData = new FormData();
    groqFormData.append("file", file, "speech.webm");
    groqFormData.append("model", model);
    groqFormData.append("language", language.split("-")[0]); // e.g. "en" instead of "en-US"

    console.log(`[STT Route] Transcribing audio with model: ${model}, size: ${file.size} bytes`);

    const response = await fetchGroq("/audio/transcriptions", {
      method: "POST",
      body: groqFormData,
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(`[STT Route] Groq transcription error (status ${response.status}):`, errText);
      
      // Handle too short/invalid audio files gracefully by returning an empty string
      if (response.status === 400 || errText.includes("too short") || errText.includes("Minimum audio length")) {
        return NextResponse.json({ text: "" });
      }
      return NextResponse.json({ error: errText }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json({ text: data.text || "" });
  } catch (err: any) {
    console.error("[STT Route] Server error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
