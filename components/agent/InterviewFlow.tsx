"use client";

import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { PhoneOff, Sparkles, CheckCircle2, AlertTriangle, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { InterviewTimer } from "@/components/interview/InterviewTimer";
import { CallStatus, StarChecklist } from "@/components/agent/types";

interface InterviewFlowProps {
  userName: string;
  profileImage?: string;
  activeType: "generate" | "interview";
  activeSessionType: string;
  callStatus: CallStatus;
  isSpeaking: boolean;
  isGeneratingFeedback: boolean;
  lastMessage: string;
  timerSecondsLeft: number | null;
  langDisplayName: string;
  starChecklist: StarChecklist;
  currentAverageWpm: number;
  fillerCount: number;
  hasSandbox: boolean;
  onTimeUp: () => void;
  onInterruptOrb: () => void;
  onStartCall: () => void;
  onDisconnect: () => void;
  t: (key: string) => string;
}

export function InterviewStatusBar({
  activeType,
  callStatus,
  timerSecondsLeft,
  langDisplayName,
  onTimeUp,
  t,
}: {
  activeType: "generate" | "interview";
  callStatus: CallStatus;
  timerSecondsLeft: number | null;
  langDisplayName: string;
  onTimeUp: () => void;
  t: (key: string) => string;
}) {
  if (callStatus === CallStatus.INACTIVE) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="w-full backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 px-6 py-3.5 rounded-2xl flex items-center justify-between flex-wrap gap-4 shadow-xl"
    >
      <div className="flex items-center gap-3">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
        </span>
        <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-wider">
          {t("active")}
        </span>
      </div>

      <div className="flex gap-6 items-center text-zinc-500 text-[11px] font-semibold">
        <div className="max-sm:hidden">
          <span className="text-zinc-600 mr-1.5">{t("language")}:</span>
          <span className="text-sky-300 font-bold">{langDisplayName}</span>
        </div>
        {activeType === "interview" && (
          <InterviewTimer initialSeconds={timerSecondsLeft} onTimeUp={onTimeUp} />
        )}
        <div>
          <span className="text-zinc-600 mr-1.5">{t("connection")}:</span>
          <span className="text-emerald-400 font-bold">{t("stable")}</span>
        </div>
      </div>
    </motion.div>
  );
}

export function InterviewFlow({
  userName,
  profileImage,
  activeSessionType,
  callStatus,
  isSpeaking,
  isGeneratingFeedback,
  lastMessage,
  starChecklist,
  currentAverageWpm,
  fillerCount,
  hasSandbox,
  onInterruptOrb,
  onStartCall,
  onDisconnect,
  t,
}: InterviewFlowProps) {
  return (
    <div className={cn("flex flex-col gap-4 w-full", hasSandbox ? "lg:col-span-6" : "col-span-1")}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full items-stretch font-mono animate-fadeIn">
        <motion.div
          whileHover={{ y: -1 }}
          onClick={onInterruptOrb}
          className={cn(
            "flex items-center justify-center flex-col gap-3.5 p-4 min-h-[175px] backdrop-blur-xl border rounded-xl flex-1 w-full shadow-2xl relative overflow-hidden transition-all duration-500",
            callStatus === CallStatus.ACTIVE && isSpeaking
              ? "bg-black/85 border-zinc-700/80 shadow-[0_0_30px_rgba(255,255,255,0.02)] cursor-pointer hover:border-zinc-500"
              : "bg-black/40 border-zinc-800/80"
          )}
        >
          <div className="relative flex justify-center items-center h-16 w-16">
            <div
              className={cn(
                "absolute inset-0 border rounded-full transition-all duration-1000",
                callStatus === CallStatus.ACTIVE && isSpeaking
                  ? "border-zinc-700/20 scale-110 bg-white/5"
                  : "border-zinc-800/20 scale-100 opacity-0"
              )}
            />
            <div
              className={cn(
                "absolute inset-1.5 border rounded-full transition-all duration-1000",
                callStatus === CallStatus.ACTIVE && isSpeaking
                  ? "border-zinc-800 scale-105 bg-white/5 animate-pulse"
                  : "border-zinc-800/10 scale-100 opacity-0"
              )}
            />
            <div
              className={cn(
                "z-10 flex items-center justify-center rounded-full size-[48px] relative border transition-all duration-500 shadow-2xl bg-zinc-950",
                callStatus === CallStatus.ACTIVE && isSpeaking
                  ? "border-zinc-300 scale-105 shadow-[0_0_15px_rgba(255,255,255,0.1)]"
                  : "border-zinc-800"
              )}
            >
              <svg
                className={cn(
                  "w-5 h-5",
                  callStatus === CallStatus.ACTIVE && isSpeaking
                    ? "text-white animate-pulse"
                    : "text-zinc-650"
                )}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <circle cx="12" cy="12" r="9" strokeWidth="1.5" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                />
              </svg>
            </div>
          </div>

          <div className="text-center flex flex-col gap-1 items-center">
            <h3 className="text-xs font-bold text-white tracking-wider uppercase font-mono text-center">
              Alex
            </h3>
            <span className="text-[7.5px] text-zinc-400 font-bold tracking-widest bg-zinc-900/60 border border-zinc-855 px-2 py-0.5 rounded uppercase font-mono">
              console_node: active
            </span>
          </div>

          {callStatus === CallStatus.ACTIVE && (
            <div className="flex flex-col items-center gap-2 w-full mt-0.5 font-mono">
              {isSpeaking ? (
                <>
                  <div className="flex items-end justify-center gap-1 h-3.5">
                    <div className="w-1 bg-white rounded-full h-2 animate-[pulse_0.7s_infinite]" />
                    <div className="w-1 bg-zinc-300 rounded-full h-3.5 animate-[pulse_1s_infinite] delay-100" />
                    <div className="w-1 bg-white rounded-full h-2.5 animate-[pulse_0.6s_infinite] delay-200" />
                    <div className="w-1 bg-zinc-300 rounded-full h-1.5 animate-[pulse_0.8s_infinite] delay-150" />
                  </div>
                  <span className="text-[7.5px] text-zinc-500 font-bold uppercase tracking-wider mt-1.5 transition-colors">
                    Click orb to interrupt
                  </span>
                </>
              ) : (
                <div className="flex items-center gap-1 h-3.5 opacity-30">
                  <span className="w-1 h-1 bg-zinc-700 rounded-full animate-bounce" />
                  <span className="w-1 h-1 bg-zinc-700 rounded-full animate-bounce delay-100" />
                  <span className="w-1 h-1 bg-zinc-700 rounded-full animate-bounce delay-200" />
                </div>
              )}
            </div>
          )}
        </motion.div>

        <motion.div
          whileHover={{ y: -1 }}
          className="flex items-center justify-center flex-col gap-3.5 p-4 min-h-[175px] backdrop-blur-xl border border-zinc-800/80 bg-black/40 rounded-xl flex-1 w-full shadow-2xl relative overflow-hidden transition-all duration-500 max-md:hidden animate-fadeIn"
        >
          <div className="relative font-mono">
            <div className="absolute -inset-0.5 rounded-full bg-zinc-800/50 p-[1px]" />
            <div className="relative w-11 h-11 rounded-full overflow-hidden bg-zinc-955 border border-zinc-800/60">
              {profileImage ? (
                <Image
                  src={profileImage}
                  alt={userName}
                  width={44}
                  height={44}
                  className="rounded-full object-cover size-full animate-fadeIn"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-zinc-950">
                  <User className="w-5 h-5 text-zinc-650" />
                </div>
              )}
            </div>
          </div>

          <div className="text-center flex flex-col gap-1 items-center w-full font-mono">
            <h3 className="text-xs font-bold text-white tracking-wide truncate max-w-[140px] text-center">
              {userName}
            </h3>
            <span className="text-[7.5px] text-zinc-400 font-bold uppercase tracking-wider bg-zinc-900/60 border border-zinc-855 px-2 py-0.5 rounded">
              candidate_session
            </span>
          </div>

          {callStatus === CallStatus.ACTIVE && (
            <div className="w-full flex flex-col gap-2 mt-1 bg-zinc-955/40 border border-zinc-900/60 p-2.5 rounded-xl font-mono">
              <div className="flex justify-between items-center text-[9px] font-bold">
                <span className="text-zinc-555 font-mono">speech_cadence</span>
                <span className="text-white">{currentAverageWpm} WPM</span>
              </div>
              <div className="w-full h-1 bg-zinc-900 rounded overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-500"
                  style={{ width: `${Math.min(100, (currentAverageWpm / 200) * 100)}%` }}
                />
              </div>

              <div className="flex justify-between text-[8px] font-bold text-zinc-555 border-t border-zinc-900/60 pt-1.5 mt-0.5">
                <span>fillers:</span>
                <span className="text-zinc-300 font-mono">count({fillerCount})</span>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {lastMessage && (
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="border border-zinc-800 rounded-xl w-full shadow-2xl relative overflow-hidden backdrop-blur-xl bg-black/60 p-6 text-center"
        >
          <div className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 mb-2 font-mono">
            {isSpeaking || callStatus !== CallStatus.ACTIVE ? "Interviewer" : "Candidate"}
          </div>
          <p
            key={lastMessage}
            className="text-sm text-white font-medium leading-relaxed max-w-xl mx-auto animate-fadeIn font-sans"
          >
            &ldquo;{lastMessage}&rdquo;
          </p>
        </motion.div>
      )}

      {callStatus === CallStatus.ACTIVE && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="p-4.5 backdrop-blur-2xl bg-zinc-950/40 border border-zinc-900 rounded-2xl flex flex-col gap-3 shadow-2xl relative overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
            <h4 className="text-[10px] font-bold uppercase text-zinc-400 tracking-wider flex items-center gap-2">
              <Sparkles className="size-3.5 text-zinc-300" />
              {activeSessionType ? `${activeSessionType} Evaluation` : t("analyzer")}
            </h4>
            <span className="text-[8px] bg-zinc-900 text-zinc-300 font-bold px-2 py-0.5 rounded-full border border-violet-500/25 uppercase tracking-wider">
              {t("insights")}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(["situation", "task", "action", "result"] as const).map((key) => (
              <div
                key={key}
                className={cn(
                  "p-2.5 rounded-xl border flex flex-col gap-1 items-center justify-center text-center transition-all duration-500 backdrop-blur-md",
                  starChecklist[key]
                    ? "bg-emerald-950/10 border-emerald-500/20 text-emerald-400 shadow-md"
                    : "bg-zinc-900/10 border-zinc-900 text-zinc-650 hover:border-zinc-800"
                )}
              >
                <CheckCircle2
                  className={cn(
                    "size-3.5 transition-colors duration-500",
                    starChecklist[key] ? "text-emerald-400" : "text-zinc-800"
                  )}
                />
                <span className="text-[9px] font-bold uppercase tracking-wider truncate max-w-full">
                  {starChecklist.labels?.[key] || t(key)}
                </span>
              </div>
            ))}
          </div>

          <AnimatePresence>
            {starChecklist.result && !starChecklist.hasMetrics && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="bg-amber-950/10 border border-amber-500/20 text-amber-400 rounded-xl p-3 text-[10px] flex gap-2.5 items-start shadow-md"
              >
                <AlertTriangle className="size-3.5 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  <strong className="text-amber-300 font-bold uppercase">
                    Missing {starChecklist.labels?.hasMetrics || "Evidence"}:
                  </strong>{" "}
                  You outlined a response, but did not support it with specific{" "}
                  {starChecklist.labels?.hasMetrics?.toLowerCase() || "details or metrics"}.
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="text-[10px] text-zinc-400 leading-relaxed bg-zinc-950/40 p-3 rounded-xl border border-zinc-900 font-semibold">
            <span className="text-zinc-300 font-bold uppercase tracking-wider mr-2">
              {t("evaluation_insights")}:
            </span>
            {starChecklist.feedback === "Begin answering the behavioral questions to start analysis."
              ? t("default_feedback")
              : starChecklist.feedback}
          </div>
        </motion.div>
      )}

      <div className="w-full flex justify-center mt-0.5">
        {isGeneratingFeedback ? (
          <div className="flex flex-col items-center gap-3 py-2 animate-pulse">
            <div className="animate-spin rounded-full h-7 w-7 border-2 border-white border-t-transparent" />
            <span className="text-[10px] text-zinc-400 font-mono font-bold uppercase tracking-wider">
              Generating Feedback...
            </span>
          </div>
        ) : callStatus !== "ACTIVE" ? (
          <button
            className="relative cursor-pointer flex items-center justify-center font-bold text-xs bg-white text-black px-8 py-3 rounded-full hover:bg-zinc-200 transition-all duration-300 active:scale-95 border border-white uppercase tracking-wider shadow-[0_4px_25px_rgba(255,255,255,0.15)]"
            onClick={onStartCall}
          >
            <span
              className={cn(
                "absolute animate-ping rounded-full opacity-40 bg-zinc-400 h-[80%] w-[80%]",
                callStatus !== "CONNECTING" && "hidden"
              )}
            />
            <span className="relative flex items-center gap-2 font-black">
              <span className="size-2 rounded-full bg-black animate-pulse" />
              {callStatus === "INACTIVE" || callStatus === "FINISHED"
                ? t("start_session")
                : t("connecting")}
            </span>
          </button>
        ) : (
          <button
            className="cursor-pointer flex items-center justify-center gap-2 font-bold text-xs bg-rose-600 hover:bg-rose-500 text-white px-8 py-3 rounded-full transition-all duration-300 active:scale-95 border border-rose-500 shadow-xl tracking-wider uppercase hover:shadow-[0_4px_25px_rgba(225,29,72,0.25)]"
            onClick={onDisconnect}
          >
            <PhoneOff className="size-4.5" /> {t("end_session")}
          </button>
        )}
      </div>
    </div>
  );
}
