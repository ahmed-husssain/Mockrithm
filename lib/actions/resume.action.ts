"use server";

import { cache } from "react";
import { db } from "@/firebase/admin";
import { ResumeDocument, ParsedResume, AtsScoreResult } from "@/types/resume";
import { assertOwnership } from "@/lib/actions/getAuthenticatedUserId";
import {
  encryptText,
  encryptParsedResumePii,
  decryptResumeDoc,
} from "@/lib/crypto/resumeEncryption";

const RETENTION_DAYS = 90;

export async function saveParsedResume(params: {
  userId: string;
  fileName: string;
  rawText: string;
  parsedData: ParsedResume;
  atsAnalysis?: AtsScoreResult;
  country?: string;
}): Promise<{ success: boolean; resumeId?: string; error?: string }> {
  try {
    await assertOwnership(params.userId);
    const { userId, fileName, rawText, parsedData, atsAnalysis, country } = params;

    const [encryptedRawText, encryptedParsedData] = await Promise.all([
      encryptText(rawText),
      encryptParsedResumePii(parsedData),
    ]);

    const resumeData: ResumeDocument = {
      userId,
      fileName,
      rawText: encryptedRawText,
      parsedData: encryptedParsedData,
      atsAnalysis,
      createdAt: new Date().toISOString(),
      deletedAt: null,
    };

    const docRef = await db
      .collection("users")
      .doc(userId)
      .collection("resumes")
      .add(resumeData);

    if (country) {
      await db.collection("users").doc(userId).set({ country }, { merge: true });
    }

    return { success: true, resumeId: docRef.id };
  } catch (error: any) {
    console.error("Error saving parsed resume:", error);
    return { success: false, error: error.message };
  }
}

export const getUserResumes = cache(async (userId: string): Promise<ResumeDocument[]> => {
  try {
    await assertOwnership(userId);
    const snapshot = await db
      .collection("users")
      .doc(userId)
      .collection("resumes")
      .orderBy("createdAt", "desc")
      .get();

    const docs = snapshot.docs
      .map((doc: any) => ({
        id: doc.id,
        ...doc.data(),
      }) as ResumeDocument)
      .filter((doc: ResumeDocument) => !doc.deletedAt);

    return await Promise.all(docs.map((doc: ResumeDocument) => decryptResumeDoc(doc)));
  } catch (error) {
    console.error("Error fetching user resumes:", error);
    return [];
  }
});

export async function getResumeById(userId: string, resumeId: string): Promise<ResumeDocument | null> {
  try {
    await assertOwnership(userId);
    const doc = await db
      .collection("users")
      .doc(userId)
      .collection("resumes")
      .doc(resumeId)
      .get();

    if (!doc.exists) {
      return null;
    }

    const data = { id: doc.id, ...doc.data() } as ResumeDocument;
    if (data.deletedAt) {
      return null;
    }

    return await decryptResumeDoc(data);
  } catch (error) {
    console.error("Error fetching resume by id:", error);
    return null;
  }
}

export async function hasUploadedResume(userId: string): Promise<boolean> {
  try {
    await assertOwnership(userId);
    const snapshot = await db
      .collection("users")
      .doc(userId)
      .collection("resumes")
      .get();

    return snapshot.docs.some((doc: any) => !doc.data()?.deletedAt);
  } catch (error) {
    console.error("Error checking for uploaded resumes:", error);
    return false; // Fail safe to false to allow them to upload
  }
}

import { SAMPLE_PROFILES } from "@/components/resume/sampleProfiles";

export async function createResumeFromTemplate(
  userId: string,
  templateId: string,
  fileName: string = "Untitled Resume"
): Promise<{ success: boolean; resumeId?: string; error?: string }> {
  try {
    await assertOwnership(userId);
    const defaultProfile = SAMPLE_PROFILES[templateId] || {
      basics: { name: "", label: "", email: "", phone: "", summary: "" },
      work: [],
      education: [],
      skills: [],
      projects: [],
      certifications: [],
      socialLinks: []
    };

    const initialResumeData: ParsedResume = {
      ...defaultProfile,
      templateId
    };

    const encryptedParsedData = await encryptParsedResumePii(initialResumeData);

    const resumeData: ResumeDocument = {
      userId,
      fileName,
      rawText: "",
      parsedData: encryptedParsedData,
      createdAt: new Date().toISOString(),
      deletedAt: null,
    };

    const docRef = await db
      .collection("users")
      .doc(userId)
      .collection("resumes")
      .add(resumeData);

    return { success: true, resumeId: docRef.id };
  } catch (error: any) {
    console.error("Error creating resume from template:", error);
    return { success: false, error: error.message };
  }
}

export async function updateResumeData(
  userId: string,
  resumeId: string,
  parsedData: ParsedResume
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertOwnership(userId);
    const encryptedParsedData = await encryptParsedResumePii(parsedData);
    await db
      .collection("users")
      .doc(userId)
      .collection("resumes")
      .doc(resumeId)
      .update({
        parsedData: encryptedParsedData,
        updatedAt: new Date().toISOString()
      });

    return { success: true };
  } catch (error: any) {
    console.error("Error updating resume data:", error);
    return { success: false, error: error.message };
  }
}

export async function saveAtsAnalysis(
  userId: string,
  resumeId: string,
  atsAnalysis: AtsScoreResult
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertOwnership(userId);
    await db
      .collection("users")
      .doc(userId)
      .collection("resumes")
      .doc(resumeId)
      .update({
        atsAnalysis,
        updatedAt: new Date().toISOString()
      });

    return { success: true };
  } catch (error: any) {
    console.error("Error saving ATS analysis:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Soft-deletes a resume and schedules hard purge after 90 days.
 */
export async function softDeleteResume(
  userId: string,
  resumeId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertOwnership(userId);
    const now = new Date();
    const purgeDate = new Date(now.getTime() + RETENTION_DAYS * 24 * 60 * 60 * 1000);

    await db
      .collection("users")
      .doc(userId)
      .collection("resumes")
      .doc(resumeId)
      .update({
        deletedAt: now.toISOString(),
        purgeAfter: purgeDate.toISOString(),
        updatedAt: now.toISOString(),
      });

    return { success: true };
  } catch (error: any) {
    console.error("Error soft-deleting resume:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Immediately hard-deletes all resume data for the authenticated user ("Delete My Data").
 */
export async function deleteMyResumeData(
  userId: string
): Promise<{ success: boolean; deletedCount?: number; error?: string }> {
  try {
    await assertOwnership(userId);
    const resumesSnap = await db
      .collection("users")
      .doc(userId)
      .collection("resumes")
      .get();

    const batch = db.batch();
    resumesSnap.docs.forEach((doc: any) => {
      batch.delete(doc.ref);
    });
    batch.set(
      db.collection("users").doc(userId),
      { resumeData: null, onboarded: false, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    await batch.commit();

    return { success: true, deletedCount: resumesSnap.size };
  } catch (error: any) {
    console.error("Error purging user resume data:", error);
    return { success: false, error: error.message };
  }
}


