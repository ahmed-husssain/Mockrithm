import type { ParsedResume, ResumeDocument } from "@/types/resume";

const ENC_PREFIX = "enc:v1:";
const IV_LENGTH = 12;

let missingKeyWarned = false;

async function getAesKey(): Promise<CryptoKey | null> {
  const rawKey = process.env.RESUME_ENCRYPTION_KEY?.trim();
  if (!rawKey) {
    if (!missingKeyWarned) {
      missingKeyWarned = true;
      console.warn(
        "[resumeEncryption] RESUME_ENCRYPTION_KEY is not set; resume PII will be stored unencrypted."
      );
    }
    return null;
  }

  // Derive a consistent 256-bit AES key via SHA-256 so any secret format works cleanly
  const encoded = new TextEncoder().encode(rawKey);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

function fromBase64(b64: string): Uint8Array {
  return new Uint8Array(Buffer.from(b64, "base64"));
}

export async function encryptText(plaintext: string): Promise<string> {
  if (!plaintext || plaintext.startsWith(ENC_PREFIX)) return plaintext;
  const key = await getAesKey();
  if (!key) return plaintext;

  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  const cipherBytes = new Uint8Array(cipherBuf);
  return `${ENC_PREFIX}${toBase64(iv)}:${toBase64(cipherBytes)}`;
}

export async function decryptText(ciphertext: string): Promise<string> {
  if (!ciphertext || !ciphertext.startsWith(ENC_PREFIX)) return ciphertext;
  const key = await getAesKey();
  if (!key) return ciphertext;

  const payload = ciphertext.slice(ENC_PREFIX.length);
  const [ivB64, ctB64] = payload.split(":");
  if (!ivB64 || !ctB64) return ciphertext;

  try {
    const iv = fromBase64(ivB64);
    const ct = fromBase64(ctB64);
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as BufferSource },
      key,
      ct as BufferSource
    );
    return new TextDecoder().decode(plainBuf);
  } catch (err) {
    console.error("[resumeEncryption] Failed to decrypt field:", err);
    return ciphertext;
  }
}

export async function encryptParsedResumePii(parsed: ParsedResume): Promise<ParsedResume> {
  if (!parsed?.basics) return parsed;
  const basics = { ...parsed.basics } as ParsedResume["basics"] & { address?: string };

  if (basics.email) basics.email = await encryptText(basics.email);
  if (basics.phone) basics.phone = await encryptText(basics.phone);
  if (basics.location) basics.location = await encryptText(basics.location);
  if (basics.address) basics.address = await encryptText(basics.address);

  return { ...parsed, basics };
}

export async function decryptParsedResumePii(parsed: ParsedResume): Promise<ParsedResume> {
  if (!parsed?.basics) return parsed;
  const basics = { ...parsed.basics } as ParsedResume["basics"] & { address?: string };

  if (basics.email) basics.email = await decryptText(basics.email);
  if (basics.phone) basics.phone = await decryptText(basics.phone);
  if (basics.location) basics.location = await decryptText(basics.location);
  if (basics.address) basics.address = await decryptText(basics.address);

  return { ...parsed, basics };
}

export async function decryptResumeDoc(doc: ResumeDocument): Promise<ResumeDocument> {
  return {
    ...doc,
    rawText: doc.rawText ? await decryptText(doc.rawText) : doc.rawText,
    parsedData: doc.parsedData ? await decryptParsedResumePii(doc.parsedData) : doc.parsedData,
  };
}
