"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { interviewLanguages } from "@/constants";
import { logger } from "@/lib/logger";
import { useInterviewState } from "@/hooks/useInterviewState";
import { useSpeechQueue } from "@/hooks/useSpeechQueue";
import { useMediaRecorder } from "@/hooks/useMediaRecorder";
import { useInterviewSessionActions } from "@/hooks/useInterviewSessionActions";
import { ErrorBoundary } from "@/components/agent/ErrorBoundary";
import { VoiceController } from "@/components/agent/VoiceController";
import { InterviewFlow, InterviewStatusBar } from "@/components/agent/InterviewFlow";
import { CodingSandbox } from "@/components/agent/CodingSandbox";
import { createTranslator } from "@/components/agent/translations";
import { CallStatus } from "@/components/agent/types";

const Agent = ({
  userName,
  userId,
  interviewId: propInterviewId,
  feedbackId: propFeedbackId,
  type: propType,
  questions: propQuestions,
  profileImage,
  firstMessage,
  codingProblem: propCodingProblem,
  userResumeData,
  role: propRole,
  sessionType: propSessionType,
  userTier = "freemium",
}: AgentProps) => {
  const [selectedVoice, setSelectedVoice] = useState("groq-autumn");
  const [selectedModel, setSelectedModel] = useState("openai/gpt-oss-20b");
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"calibration" | "leaderboard">("calibration");
  const [selectedStt, setSelectedStt] = useState<"browser" | "whisper-v3" | "whisper-turbo">(
    "whisper-turbo"
  );
  const selectedSttRef = useRef<string>("whisper-turbo");
  useEffect(() => {
    selectedSttRef.current = selectedStt;
  }, [selectedStt]);

  const [selectedLanguage, setSelectedLanguage] = useState("en-US");
  const languageRef = useRef("en-US");
  useEffect(() => {
    languageRef.current = selectedLanguage;
    if (selectedLanguage === "ar-SA") {
      setSelectedVoice("groq-noura");
    } else if (selectedVoice.startsWith("groq-")) {
      setSelectedVoice("groq-autumn");
    }
  }, [selectedLanguage]);

  const state = useInterviewState({
    propType,
    propQuestions,
    propCodingProblem,
    propInterviewId,
    propFeedbackId,
    propRole,
    propSessionType,
    firstMessage,
  });

  const currentLangConfig =
    interviewLanguages.find((l) => l.code === selectedLanguage) || interviewLanguages[0];
  const effectiveVoice = currentLangConfig.neuralTTS ? selectedVoice : "local";

  const onSpeechFinishedRef = useRef<() => void>(() => {});
  const onSpeechCapturedRef = useRef<(text: string) => void>(() => {});
  const lastCodeTypedRef = useRef<number>(Date.now());

  const speech = useSpeechQueue({
    effectiveVoice,
    languageRef,
    isCallActiveRef: state.isCallActiveRef,
    onSpeechFinished: () => onSpeechFinishedRef.current(),
  });

  const recorder = useMediaRecorder({
    selectedSttRef,
    languageRef,
    isCallActiveRef: state.isCallActiveRef,
    isProcessingRef: state.isProcessingRef,
    isSpeakingRef: speech.isSpeakingRef,
    isGreetingRef: state.isGreetingRef,
    turnStartRef: state.turnStartRef,
    setLastMessage: state.setLastMessage,
    onSpeechCaptured: (text) => onSpeechCapturedRef.current(text),
    onUserInterruptTTS: () => {
      speech.stopTTSPlayback();
      speech.setIsSpeaking(false);
    },
    onCheckCodingInactivity: () => Date.now() - lastCodeTypedRef.current,
  });

  const actions = useInterviewSessionActions({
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
  });

  onSpeechFinishedRef.current = actions.handleSpeechFinishedCycle;
  onSpeechCapturedRef.current = actions.handleSpeechCompleted;

  useEffect(() => {
    return () => {
      state.isCallActiveRef.current = false;
      recorder.isListeningRef.current = false;
      recorder.submittedThisTurnRef.current = false;
      if (recorder.silenceTimerRef.current) clearTimeout(recorder.silenceTimerRef.current);
      if (state.timerIntervalRef.current) clearInterval(state.timerIntervalRef.current);
      speech.stopTTSPlayback();
      try {
        recorder.recognitionRef.current?.abort();
      } catch {}
    };
  }, []);

  const t = createTranslator(selectedLanguage);
  const wpmList = state.userWPMsRef.current;
  const currentAverageWpm =
    wpmList.length > 0
      ? Math.round(wpmList.reduce((a, b) => a + b, 0) / wpmList.length)
      : 135;
  const fillerCount =
    (state.fillerCountsRef.current?.like || 0) +
    (state.fillerCountsRef.current?.um || 0) +
    (state.fillerCountsRef.current?.uh || 0);
  const hasSandbox = Boolean(state.activeCodingProblem && state.showSandbox);

  return (
    <div className="w-full flex flex-col gap-6 font-mona-sans text-zinc-100 selection:bg-violet-500/30 selection:text-white">
      <ErrorBoundary section="VoiceController">
        <VoiceController
          userId={userId}
          userTier={userTier}
          callStatus={state.callStatus}
          showDurationModal={state.showDurationModal}
          setShowDurationModal={state.setShowDurationModal}
          startCallWithDuration={actions.startCallWithDuration}
          showSettings={showSettings}
          setShowSettings={setShowSettings}
          settingsTab={settingsTab}
          setSettingsTab={setSettingsTab}
          selectedLanguage={selectedLanguage}
          setSelectedLanguage={setSelectedLanguage}
          selectedModel={selectedModel}
          setSelectedModel={setSelectedModel}
          selectedVoice={selectedVoice}
          setSelectedVoice={setSelectedVoice}
          selectedStt={selectedStt}
          setSelectedStt={setSelectedStt}
          t={t}
        />
      </ErrorBoundary>

      <InterviewStatusBar
        activeType={state.activeType}
        callStatus={state.callStatus}
        timerSecondsLeft={state.timerSecondsLeft}
        langDisplayName={currentLangConfig.name.split(" (")[0]}
        onTimeUp={() => {
          logger.info("[Agent] Time is up! Finishing session...");
          state.isTimerEndingRef.current = true;
          if (state.typeRef.current === "interview") {
            actions.handleSpeechCompleted(
              "[SYSTEM: Time is up. Conclude the interview warmly, thank the candidate, and ALWAYS append '[END_CALL]' at the very end.]"
            );
            setTimeout(() => {
              if (state.isCallActiveRef.current) actions.handleDisconnect();
            }, 8000);
          } else {
            actions.handleDisconnect();
          }
        }}
        t={t}
      />

      <div
        className={cn(
          "grid grid-cols-1 gap-5 items-start w-full",
          hasSandbox ? "lg:grid-cols-12" : "max-w-4xl mx-auto"
        )}
      >
        <ErrorBoundary section="InterviewFlow">
          <InterviewFlow
            userName={userName}
            profileImage={profileImage}
            activeType={state.activeType}
            activeSessionType={state.activeSessionType}
            callStatus={state.callStatus}
            isSpeaking={speech.isSpeaking}
            isGeneratingFeedback={state.isGeneratingFeedback}
            lastMessage={state.lastMessage}
            timerSecondsLeft={state.timerSecondsLeft}
            langDisplayName={currentLangConfig.name.split(" (")[0]}
            starChecklist={state.starChecklist}
            currentAverageWpm={currentAverageWpm}
            fillerCount={fillerCount}
            hasSandbox={hasSandbox}
            onTimeUp={() => {}}
            onInterruptOrb={() => {
              if (state.callStatus === CallStatus.ACTIVE && speech.isSpeaking) {
                speech.stopTTSPlayback();
                speech.setIsSpeaking(false);
                recorder.resumeListeningAfterSpeech();
              }
            }}
            onStartCall={actions.handleCall}
            onDisconnect={actions.handleDisconnect}
            t={t}
          />
        </ErrorBoundary>

        <ErrorBoundary section="CodingSandbox">
          <CodingSandbox
            codingProblem={state.activeCodingProblem}
            showSandbox={state.showSandbox}
            code={state.code}
            onCodeChange={(val) => {
              lastCodeTypedRef.current = Date.now();
              state.handleCodeChange(val);
            }}
            callStatus={state.callStatus}
            isCodingStuck={state.isCodingStuck}
            onRequestHint={actions.requestSocraticHint}
            onCheckSolution={actions.checkSolutionAndProceed}
            t={t}
          />
        </ErrorBoundary>
      </div>
    </div>
  );
};

export default Agent;
