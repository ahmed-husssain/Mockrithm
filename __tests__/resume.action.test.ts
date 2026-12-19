import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockClerkAuth, mockResumesAdd, mockResumesGet, mockUserSet, mockBatchDelete, mockBatchSet, mockBatchCommit } =
  vi.hoisted(() => ({
    mockClerkAuth: vi.fn(),
    mockResumesAdd: vi.fn(),
    mockResumesGet: vi.fn(),
    mockUserSet: vi.fn(),
    mockBatchDelete: vi.fn(),
    mockBatchSet: vi.fn(),
    mockBatchCommit: vi.fn(),
  }));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockClerkAuth,
}));

vi.mock("@/firebase/admin", () => ({
  db: {
    batch: vi.fn(() => ({
      delete: mockBatchDelete,
      set: mockBatchSet,
      commit: mockBatchCommit,
    })),
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        set: mockUserSet,
        collection: vi.fn(() => ({
          add: mockResumesAdd,
          orderBy: vi.fn(() => ({ get: mockResumesGet })),
          get: mockResumesGet,
        })),
      })),
    })),
  },
}));

import { encryptText, decryptText } from "@/lib/crypto/resumeEncryption";
import { saveParsedResume, getUserResumes, deleteMyResumeData } from "@/lib/actions/resume.action";
import type { ParsedResume } from "@/types/resume";

const sampleParsed: ParsedResume = {
  basics: {
    name: "Jane Doe",
    label: "Software Engineer",
    email: "jane@example.com",
    phone: "+1-555-0100",
    summary: "Experienced engineer",
    location: "San Francisco, CA",
  },
  work: [],
  education: [],
  skills: ["TypeScript"],
  projects: [],
  certifications: [],
  socialLinks: [],
};

describe("resume.action & AES-GCM encryption", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RESUME_ENCRYPTION_KEY = "test-secret-encryption-key-32-bytes!";
    mockClerkAuth.mockResolvedValue({ userId: "user_1" });
  });

  it("encryptText and decryptText round-trip sensitive text", async () => {
    const cipher = await encryptText("jane@example.com");
    expect(cipher.startsWith("enc:v1:")).toBe(true);
    expect(cipher).not.toContain("jane@example.com");

    const plain = await decryptText(cipher);
    expect(plain).toBe("jane@example.com");
  });

  it("saveParsedResume encrypts rawText and PII before writing to Firestore", async () => {
    mockResumesAdd.mockResolvedValue({ id: "res_1" });

    const res = await saveParsedResume({
      userId: "user_1",
      fileName: "resume.pdf",
      rawText: "Confidential resume raw text",
      parsedData: sampleParsed,
    });

    expect(res).toEqual({ success: true, resumeId: "res_1" });
    const written = mockResumesAdd.mock.calls[0][0];
    expect(written.rawText.startsWith("enc:v1:")).toBe(true);
    expect(written.parsedData.basics.email.startsWith("enc:v1:")).toBe(true);
    expect(written.parsedData.basics.phone.startsWith("enc:v1:")).toBe(true);
    expect(written.deletedAt).toBeNull();
  });

  it("getUserResumes decrypts PII and filters out soft-deleted resumes", async () => {
    const encRaw = await encryptText("Secret raw text");
    const encEmail = await encryptText("jane@example.com");

    mockResumesGet.mockResolvedValue({
      docs: [
        {
          id: "res_active",
          data: () => ({
            userId: "user_1",
            fileName: "active.pdf",
            rawText: encRaw,
            parsedData: { ...sampleParsed, basics: { ...sampleParsed.basics, email: encEmail } },
            createdAt: "2026-01-01T00:00:00.000Z",
            deletedAt: null,
          }),
        },
        {
          id: "res_deleted",
          data: () => ({
            userId: "user_1",
            fileName: "deleted.pdf",
            rawText: encRaw,
            parsedData: sampleParsed,
            createdAt: "2026-01-01T00:00:00.000Z",
            deletedAt: "2026-02-01T00:00:00.000Z",
          }),
        },
      ],
    });

    const resumes = await getUserResumes("user_1");
    expect(resumes).toHaveLength(1);
    expect(resumes[0].id).toBe("res_active");
    expect(resumes[0].rawText).toBe("Secret raw text");
    expect(resumes[0].parsedData.basics.email).toBe("jane@example.com");
  });

  it("deleteMyResumeData purges all user resumes and resets user resumeData", async () => {
    mockResumesGet.mockResolvedValue({
      size: 2,
      docs: [{ ref: "ref_1" }, { ref: "ref_2" }],
    });
    mockBatchCommit.mockResolvedValue(undefined);

    const res = await deleteMyResumeData("user_1");
    expect(res).toEqual({ success: true, deletedCount: 2 });
    expect(mockBatchDelete).toHaveBeenCalledTimes(2);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });
});
