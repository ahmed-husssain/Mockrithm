"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createFeedback } from "@/lib/actions/general.action";
import { interviewer } from "@/constants";
import { logger } from "@/lib/logger";
import { CallStatus, SavedMessage } from "@/components/agent/types";
import { buildSystemPrompt, buildWelcomeGreeting } from "@/components/agent/prompts";

const STT_CORRECTIONS: Record<string, string> = {
  "practice for this whole": "practice for this role",
  "practice for the whole": "practice for the role",
  "yo yo exercise": "UI UX design",
  "yo-yo exercise": "UI UX design",
  "yo yo design": "UI UX design",
  "yo-yo design": "UI UX design",
  "yo yo": "UI/UX",
  "yo-yo": "UI/UX",
  una: "Q&A",
  "you and a": "Q&A",
  "you and are": "Q&A",
  "you and R": "Q&A",
  "q and a": "Q&A",
  "q & a": "Q&A",
  qna: "Q&A",
};

function cleanSttTranscript(text: string, language: string): string {
  let cleaned = text;
  if (language === "ur-PK") {
    cleaned = cleaned
      .replace(/\b(امم|ام|آں|اے|اےے|اےےے)\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  const parts = cleaned.split(/(?<=[\.\!\?])\s+|(?<=\.\.\.)\s+/);
  if (parts.length > 1) {
    const uniqueParts: string[] = [];
    parts.forEach((part) => {
      const norm = part.trim().toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "");
      const prev = uniqueParts[uniqueParts.length - 1];
      const prevNorm = prev
        ? prev.trim().toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "")
        : "";
      if (norm && norm !== prevNorm) uniqueParts.push(part);
    });
    if (uniqueParts.length > 0) cleaned = uniqueParts.join(" ");
  }

  for (const [misheard, correction] of Object.entries(STT_CORRECTIONS)) {
    cleaned = cleaned.replace(new RegExp(`\\b${misheard}\\b`, "gi"), correction);
  }
  return cleaned;
}

export function useInterviewSessionActions(ctx: {
  userName: string;
  userId?: string;
  firstMessage?: string;
  userResumeData?: any;
  selectedLanguage: string;
  selectedModel: string;
  effectiveVoice: string;
  languageRef: React.MutableRefObject<string>;
  state: any;
  speech: any;
  recorder: any;
}) {
  const router = useRouter();
  const {
    userName,
    userId,
    firstMessage,
    userResumeData,
    selectedLanguage,
    selectedModel,
    effectiveVoice,
    languageRef,
    state,
    speech,
    recorder,
  } = ctx;

  const handleDisconnect = () => {
    state.setCallStatus(
      state.typeRef.current === "generate" ? CallStatus.INACTIVE : CallStatus.FINISHED
    );
    state.isCallActiveRef.current = false;
    recorder.isListeningRef.current = false;
    recorder.submittedThisTurnRef.current = false;

    if (state.typeRef.current === "generate") {
      state.setLastMessage("");
      state.setMessages([]);
    }
    if (recorder.silenceTimerRef.current) {
      clearTimeout(recorder.silenceTimerRef.current);
      recorder.silenceTimerRef.current = null;
    }
    if (state.timerIntervalRef.current) {
      clearInterval(state.timerIntervalRef.current);
      state.timerIntervalRef.current = null;
    }
    state.setTimerSecondsLeft(null);

    speech.stopTTSPlayback();
    recorder.stopWhisperRecordingOnly();
    try {
      recorder.recognitionRef.current?.stop();
    } catch {}
  };

  const handleNewStreamToken = (token: string) => {
    speech.accumulatedTextRef.current += token;

    if (/\[SHOW[-_ ]?SANDBOX\]/i.test(speech.accumulatedTextRef.current)) {
      state.setShowSandbox(true);
      if (!state.codingProblemRef.current) {
        state.setActiveCodingProblem({
          title: "Technical Sandbox Workspace",
          description:
            "Write or edit your solution in the editor below. The interviewer will review your code in real-time.",
          templateCode: `// Write your solution here\n`,
          language: "javascript",
        });
      }
      if (state.hasSubmittedCurrentCodeRef.current) {
        state.setCode("");
        state.hasSubmittedCurrentCodeRef.current = false;
      }
      try {
        recorder.recognitionRef.current?.stop();
      } catch {}
    }

    const displayClean = speech.accumulatedTextRef.current
      .replace(/\[SHOW[-_ ]?SANDBOX\]/gi, "")
      .replace(/\[END[-_ ]?CALL\]/gi, "")
      .trim();
    state.setLastMessage(displayClean);

    speech.sentenceBufferRef.current += token;
    const match = speech.sentenceBufferRef.current.match(/[.?!;\n]/);
    if (match) {
      const idx = speech.sentenceBufferRef.current.indexOf(match[0]);
      const chunk = speech.sentenceBufferRef.current.substring(0, idx + 1).trim();
      if (chunk.length > 0) {
        speech.sentenceBufferRef.current = speech.sentenceBufferRef.current.substring(idx + 1);
        speech.queueSpeechChunk(
          chunk.replace(/\[SHOW[-_ ]?SANDBOX\]/gi, "").replace(/\[END[-_ ]?CALL\]/gi, "").trim()
        );
      }
    }
  };

  const handleSpeechCompleted = async (text: string) => {
    if (recorder.submittedTextRef.current === text) {
      state.isProcessingRef.current = false;
      return;
    }
    state.isProcessingRef.current = true;
    recorder.submittedTextRef.current = text;

    const isSystemPrompt = text.startsWith("[SYSTEM:");
    if (!isSystemPrompt && state.turnStartRef.current) {
      const durationMin = (Date.now() - state.turnStartRef.current) / 1000 / 60;
      const words = text.split(/\s+/).filter(Boolean);
      if (durationMin > 0.05 && words.length > 2) {
        state.userWPMsRef.current.push(words.length / durationMin);
      }
    }
    state.turnStartRef.current = null;

    if (recorder.silenceTimerRef.current) {
      clearTimeout(recorder.silenceTimerRef.current);
      recorder.silenceTimerRef.current = null;
    }
    try {
      recorder.recognitionRef.current?.stop();
    } catch {}

    speech.stopTTSPlayback();
    speech.accumulatedTextRef.current = "";
    speech.sentenceBufferRef.current = "";
    speech.speechQueueRef.current = [];
    speech.isSpeakingActiveRef.current = false;
    speech.streamCompletedRef.current = false;

    let cleanedText = cleanSttTranscript(text, languageRef.current);
    if (state.isTimerEndingRef.current && state.typeRef.current === "interview") {
      cleanedText +=
        "\n[SYSTEM: Time is up. Conclude the interview warmly, thank the candidate, and ALWAYS append '[END_CALL]' at the very end.]";
    }

    const nextMessages: SavedMessage[] = [
      ...state.messagesRef.current,
      { role: "user", content: cleanedText },
    ];
    state.setMessages(nextMessages);
    speech.setIsSpeaking(false);

    fetch("/api/interview/analyze-star", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: cleanedText,
        role: state.roleRef.current,
        type: state.sessionTypeRef.current,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && !data.error) state.setStarChecklist(data);
      })
      .catch((err) => logger.error("Error analyzing STAR:", err));

    try {
      const systemPrompt = buildSystemPrompt({
        type: state.typeRef.current,
        userName,
        language: languageRef.current,
        questions: state.questionsRef.current,
        codingProblem: state.codingProblemRef.current,
        code: state.codeRef.current,
        role: state.roleRef.current,
        sessionType: state.sessionTypeRef.current,
        selectedDuration: state.selectedDurationRef.current,
        userResumeData,
      });

      state.setLastMessage("AI is thinking...");
      speech.setIsSpeaking(true);

      const response = await fetch("/api/meow/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          messages: [{ role: "system", content: systemPrompt }, ...nextMessages],
          stream: true,
        }),
      });
      if (!response.ok) throw new Error(`Chat API error: ${response.status}`);

      const reader = response.body?.getReader();
      if (!reader) throw new Error("Failed to get reader");

      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let boundary = buffer.indexOf("\n");
        while (boundary !== -1) {
          const line = buffer.substring(0, boundary).trim();
          buffer = buffer.substring(boundary + 1);
          if (line.startsWith("data: ")) {
            const dataStr = line.substring(6).trim();
            if (dataStr === "[DONE]") break;
            try {
              const token = JSON.parse(dataStr).choices?.[0]?.delta?.content || "";
              if (token) handleNewStreamToken(token);
            } catch {}
          }
          boundary = buffer.indexOf("\n");
        }
      }

      speech.streamCompletedRef.current = true;
      if (speech.sentenceBufferRef.current.trim().length > 0) {
        const chunk = speech.sentenceBufferRef.current.trim();
        speech.sentenceBufferRef.current = "";
        speech.queueSpeechChunk(chunk);
      } else if (effectiveVoice === "local") {
        if (
          speech.localSpeechQueueCountRef.current === 0 ||
          speech.localSpeechFinishedCountRef.current === speech.localSpeechQueueCountRef.current
        ) {
          speech.localSpeechQueueCountRef.current = 0;
          speech.localSpeechFinishedCountRef.current = 0;
          handleSpeechFinishedCycle();
        }
      } else if (speech.speechQueueRef.current.length === 0 && !speech.isSpeakingActiveRef.current) {
        handleSpeechFinishedCycle();
      }
    } catch (e: any) {
      logger.error("[Agent] LLM streaming failed:", e);
      state.setLastMessage("Error: " + e.message);
      state.isProcessingRef.current = false;
      setTimeout(() => handleSpeechFinishedCycle(), 3000);
    }
  };

  async function transitionToInterview() {
    recorder.stopWhisperRecordingOnly();
    try {
      recorder.recognitionRef.current?.abort();
    } catch {}
    recorder.isListeningRef.current = false;
    state.isProcessingRef.current = true;
    speech.setIsSpeaking(true);
    state.setLastMessage("Configuring your interview questions. Please hold on...");

    try {
      const res = await fetch("/api/interview/parse-and-create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: state.messagesRef.current.map((m: SavedMessage) => ({
            role: m.role,
            content: m.content,
          })),
          userid: userId,
          userResumeData,
          language: selectedLanguage,
          duration: state.selectedDuration,
        }),
      });
      if (!res.ok) throw new Error(`Server returned status ${res.status}`);

      const data = await res.json();
      if (!data.success || !data.interviewId) throw new Error("Failed to parse and create interview");

      state.setActiveQuestions(data.questions || []);
      state.setActiveCodingProblem(data.codingProblem || null);
      state.setActiveInterviewId(data.interviewId);
      state.setActiveType("interview");
      state.setActiveFeedbackId(null);
      state.setActiveRole(data.role || "");
      state.setActiveSessionType(data.type || "");
      state.setActiveFirstMessage(data.firstMessage || "");

      const welcome = data.firstMessage || "Okay, let's start the interview.";
      state.setLastMessage(welcome);
      state.setMessages([{ role: "assistant", content: welcome }]);

      const chosenDuration = state.selectedDurationRef.current || "medium";
      state.setTimerSecondsLeft(
        chosenDuration === "brief" ? 300 : chosenDuration === "medium" ? 600 : null
      );

      state.isCallActiveRef.current = true;
      state.setCallStatus(CallStatus.ACTIVE);
      speech.setIsSpeaking(true);

      state.isGreetingRef.current = true;
      await speech.speakSentence(welcome);
      state.isGreetingRef.current = false;

      speech.setIsSpeaking(false);
      recorder.submittedTextRef.current = "";
      recorder.submittedThisTurnRef.current = false;
      recorder.isListeningRef.current = false;
      state.setLastMessage("Listening... Speak now");
      state.isProcessingRef.current = false;
      recorder.startListening();
    } catch (err: any) {
      logger.error("[Agent] transitionToInterview failed:", err);
      state.setLastMessage("Failed to start interview. Ending call.");
      setTimeout(() => handleDisconnect(), 3000);
    } finally {
      state.isProcessingRef.current = false;
    }
  }

  function handleSpeechFinishedCycle() {
    state.isProcessingRef.current = false;
    speech.setIsSpeaking(false);
    const fullMessageText = speech.accumulatedTextRef.current.trim();

    if (!state.isCallActiveRef.current) return;
    if (fullMessageText.length > 0) {
      state.setMessages((prev: SavedMessage[]) => [
        ...prev,
        { role: "assistant" as const, content: fullMessageText },
      ]);
      speech.accumulatedTextRef.current = "";
    }

    const lowercaseMsg = fullMessageText.toLowerCase();
    let isGoodbye = lowercaseMsg.includes("[end_call]");
    if (!isGoodbye && state.typeRef.current === "generate") {
      const hasSelection =
        lowercaseMsg.includes("technical") ||
        lowercaseMsg.includes("sandbox") ||
        lowercaseMsg.includes("coding");
      const hasStart =
        lowercaseMsg.includes("started") ||
        lowercaseMsg.includes("begin") ||
        lowercaseMsg.includes("starting") ||
        lowercaseMsg.includes("start the") ||
        lowercaseMsg.includes("let's get") ||
        lowercaseMsg.includes("let's start");
      if (hasSelection && hasStart) isGoodbye = true;
    }

    if (isGoodbye) {
      if (state.typeRef.current === "generate") {
        transitionToInterview();
      } else {
        if (state.timerIntervalRef.current) {
          clearInterval(state.timerIntervalRef.current);
          state.timerIntervalRef.current = null;
        }
        let attempts = 0;
        const checkAndDisconnect = () => {
          attempts++;
          const isAudioPlaying =
            speech.audioRef.current &&
            !speech.audioRef.current.paused &&
            !speech.audioRef.current.ended;
          if ((speech.isSpeakingActiveRef.current || isAudioPlaying) && attempts < 20) {
            setTimeout(checkAndDisconnect, 250);
          } else {
            speech.setIsSpeaking(false);
            speech.isSpeakingActiveRef.current = false;
            handleDisconnect();
          }
        };
        setTimeout(checkAndDisconnect, 1000);
      }
    } else {
      recorder.submittedTextRef.current = "";
      recorder.submittedThisTurnRef.current = false;
      recorder.isListeningRef.current = false;
      if (state.showSandbox && !state.hasSubmittedCurrentCodeRef.current) {
        state.setLastMessage("Sandbox Active. Voice disabled — use sandbox buttons or submit when done.");
      } else {
        state.setLastMessage("Listening... Speak now");
        recorder.startListening();
      }
    }
  }

  const startCallWithDuration = async (duration: "brief" | "medium" | "lengthy") => {
    state.setSelectedDuration(duration);
    state.selectedDurationRef.current = duration;
    state.setShowDurationModal(false);
    state.isTimerEndingRef.current = false;

    const durationSeconds = duration === "brief" ? 300 : duration === "medium" ? 600 : null;
    state.setCallStatus(CallStatus.CONNECTING);
    state.isCallActiveRef.current = true;
    state.isProcessingRef.current = false;
    recorder.isListeningRef.current = false;
    recorder.submittedThisTurnRef.current = false;
    speech.accumulatedTextRef.current = "";
    speech.sentenceBufferRef.current = "";
    speech.speechQueueRef.current = [];
    state.setTimerSecondsLeft(state.activeType === "generate" ? null : durationSeconds);

    const welcomeMsg = buildWelcomeGreeting({
      type: state.activeType,
      userName,
      selectedLanguage,
      activeFirstMessage: state.activeFirstMessage,
      firstMessage,
      defaultFirstMessage: interviewer.firstMessage,
      userResumeData,
    });

    state.setMessages([]);
    state.setCallStatus(CallStatus.ACTIVE);
    speech.setIsSpeaking(true);
    state.setLastMessage(welcomeMsg);
    state.setMessages([{ role: "assistant", content: welcomeMsg }]);

    state.isGreetingRef.current = true;
    await speech.speakSentence(welcomeMsg);
    state.isGreetingRef.current = false;

    if (state.isCallActiveRef.current) {
      speech.setIsSpeaking(false);
      recorder.submittedTextRef.current = "";
      recorder.submittedThisTurnRef.current = false;
      recorder.isListeningRef.current = false;
      state.setLastMessage("Listening... Speak now");
      recorder.startListening();
    }
  };

  const checkSolutionAndProceed = () => {
    if (state.callStatus !== CallStatus.ACTIVE || state.isProcessingRef.current) return;
    const isWritten =
      state.codingProblemRef.current?.language === "text" ||
      state.codingProblemRef.current?.language === "markdown";

    const qKey = `Question ${Object.keys(state.interviewCodesRef.current).length + 1}`;
    state.interviewCodesRef.current[qKey] = state.codeRef.current;
    state.hasSubmittedCurrentCodeRef.current = true;

    const proceedPrompt = isWritten
      ? `[SYSTEM: The candidate has submitted their draft text: "${state.codeRef.current}". Evaluate briefly and ask one follow-up question verbally before transitioning.]`
      : `[SYSTEM: The candidate has submitted their code solution: "${state.codeRef.current}". Evaluate briefly and ask one follow-up question verbally before transitioning.]`;
    handleSpeechCompleted(proceedPrompt);
  };

  const requestSocraticHint = () => {
    if (state.callStatus !== CallStatus.ACTIVE || state.isProcessingRef.current) return;
    const isWritten =
      state.codingProblemRef.current?.language === "text" ||
      state.codingProblemRef.current?.language === "markdown";
    handleSpeechCompleted(
      isWritten
        ? "I am stuck on this writing prompt. Can you give me a helpful hint or suggestion?"
        : "I am stuck on this coding problem. Can you give me a Socratic hint about my current code?"
    );
  };

  useEffect(() => {
    if (state.messages.length > 0) {
      const visible = state.messages.filter((m: SavedMessage) => m.role !== "system");
      if (visible.length > 0) {
        state.setLastMessage(visible[visible.length - 1].content.split("[SYSTEM:")[0].trim());
      }
    }

    const generateFeedback = async (msgs: SavedMessage[]) => {
      state.setIsGeneratingFeedback(true);
      const sumWpm = state.userWPMsRef.current.reduce((a: number, b: number) => a + b, 0);
      const averageWpm =
        state.userWPMsRef.current.length > 0
          ? Math.round(sumWpm / state.userWPMsRef.current.length)
          : 0;
      const topFillerWords = Object.entries(state.fillerCountsRef.current)
        .map(([word, count]) => ({ word, count: Number(count) }))
        .filter((item) => item.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);

      let candidateCodeData = "";
      if (Object.keys(state.interviewCodesRef.current).length > 0) {
        const count = Object.keys(state.interviewCodesRef.current).length;
        if (
          state.codeRef.current &&
          state.codeRef.current !== state.interviewCodesRef.current[`Question ${count}`]
        ) {
          state.interviewCodesRef.current[`Question ${count + 1}`] = state.codeRef.current;
        }
        candidateCodeData = JSON.stringify(state.interviewCodesRef.current);
      } else {
        candidateCodeData = state.codeRef.current || "";
      }

      try {
        const { success, feedbackId: id } = await createFeedback({
          interviewId: state.activeInterviewId!,
          userId: userId!,
          transcript: msgs
            .map((m) => ({
              role: m.role,
              content: m.content.split("[SYSTEM:")[0].trim(),
            }))
            .filter((m) => m.content.length > 0),
          feedbackId: state.activeFeedbackId || undefined,
          averageWpm,
          topFillerWords,
          candidateCode: state.codingProblemRef.current ? candidateCodeData : undefined,
        });

        if (success && id) {
          router.push(`/interview/${state.activeInterviewId}/feedback`);
        } else {
          state.setIsGeneratingFeedback(false);
          router.push("/");
        }
      } catch (err) {
        logger.error("Failed to generate feedback:", err);
        state.setIsGeneratingFeedback(false);
        router.push("/");
      }
    };

    if (state.callStatus === CallStatus.FINISHED && state.activeType === "interview") {
      generateFeedback(state.messagesRef.current);
    }
  }, [state.messages, state.callStatus]);

  return {
    handleCall: () => state.setShowDurationModal(true),
    startCallWithDuration,
    handleDisconnect,
    handleSpeechCompleted,
    handleSpeechFinishedCycle,
    checkSolutionAndProceed,
    requestSocraticHint,
  };
}
