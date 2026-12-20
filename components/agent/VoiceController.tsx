"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Settings, Trophy, Languages, Brain, Volume2, Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { EloLeaderboard } from "@/components/interview/EloLeaderboard";
import { interviewLanguages } from "@/constants";
import { CallStatus } from "@/components/agent/types";

interface VoiceControllerProps {
  userId?: string;
  userTier: string;
  callStatus: CallStatus;
  showDurationModal: boolean;
  setShowDurationModal: (open: boolean) => void;
  startCallWithDuration: (duration: "brief" | "medium" | "lengthy") => void;
  showSettings: boolean;
  setShowSettings: (open: boolean) => void;
  settingsTab: "calibration" | "leaderboard";
  setSettingsTab: (tab: "calibration" | "leaderboard") => void;
  selectedLanguage: string;
  setSelectedLanguage: (lang: string) => void;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  selectedVoice: string;
  setSelectedVoice: (voice: string) => void;
  selectedStt: "browser" | "whisper-v3" | "whisper-turbo";
  setSelectedStt: (stt: "browser" | "whisper-v3" | "whisper-turbo") => void;
  t: (key: string) => string;
}

export function VoiceController({
  userId,
  userTier,
  callStatus,
  showDurationModal,
  setShowDurationModal,
  startCallWithDuration,
  showSettings,
  setShowSettings,
  settingsTab,
  setSettingsTab,
  selectedLanguage,
  setSelectedLanguage,
  selectedModel,
  setSelectedModel,
  selectedVoice,
  setSelectedVoice,
  selectedStt,
  setSelectedStt,
  t,
}: VoiceControllerProps) {
  const currentLangConfig =
    interviewLanguages.find((l) => l.code === selectedLanguage) || interviewLanguages[0];

  return (
    <>
      <AnimatePresence>
        {showDurationModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", damping: 20 }}
              className="relative w-full max-w-sm mx-4 bg-zinc-950 border border-zinc-800 rounded-2xl p-7 shadow-2xl"
            >
              <button
                onClick={() => setShowDurationModal(false)}
                className="absolute top-4 right-4 text-zinc-600 hover:text-zinc-300 transition-colors text-xs font-bold"
              >
                ✕
              </button>
              <h2 className="text-sm font-bold text-white uppercase tracking-widest mb-1">
                {t("interview_length")}
              </h2>
              <p className="text-[11px] text-zinc-500 mb-6">{t("length_desc")}</p>
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => startCallWithDuration("brief")}
                  className="group w-full flex items-center justify-between px-5 py-4 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:border-emerald-500/40 hover:bg-emerald-950/20 transition-all duration-300 cursor-pointer"
                >
                  <div className="text-left">
                    <div className="text-xs font-bold text-white uppercase tracking-wider group-hover:text-emerald-300 transition-colors">
                      {t("brief")}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">{t("brief_desc")}</div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-400 bg-zinc-300/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                    5 min
                  </span>
                </button>
                <button
                  onClick={() => startCallWithDuration("medium")}
                  className="group w-full flex items-center justify-between px-5 py-4 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:border-amber-500/40 hover:bg-amber-950/20 transition-all duration-300 cursor-pointer"
                >
                  <div className="text-left">
                    <div className="text-xs font-bold text-white uppercase tracking-wider group-hover:text-amber-300 transition-colors">
                      {t("medium")}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">{t("medium_desc")}</div>
                  </div>
                  <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full">
                    10 min
                  </span>
                </button>
                <button
                  onClick={() => startCallWithDuration("lengthy")}
                  className="group w-full flex items-center justify-between px-5 py-4 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:border-violet-500/40 hover:bg-violet-950/20 transition-all duration-300 cursor-pointer"
                >
                  <div className="text-left">
                    <div className="text-xs font-bold text-white uppercase tracking-wider group-hover:text-violet-300 transition-colors">
                      {t("lengthy")}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">{t("lengthy_desc")}</div>
                  </div>
                  <span className="text-[10px] font-bold text-zinc-300 bg-zinc-900 border border-violet-500/20 px-2.5 py-1 rounded-full">
                    {t("no_limit")}
                  </span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {callStatus === CallStatus.INACTIVE && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className={cn(
            "w-full mx-auto p-6 backdrop-blur-2xl bg-zinc-950/40 rounded-2xl flex flex-col gap-5 border border-zinc-900 shadow-2xl relative overflow-hidden group transition-all duration-300",
            showSettings && settingsTab === "leaderboard" ? "max-w-4xl" : "max-w-xl"
          )}
        >
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-widest flex items-center gap-2">
              <span className="p-1.5 bg-zinc-900 rounded-lg border border-zinc-800">
                <Settings className="size-4 text-white" />
              </span>
              {t("calibration")}
            </h4>

            <div className="flex items-center gap-2">
              {showSettings && (
                <div className="flex items-center bg-zinc-900/90 p-1 rounded-xl border border-zinc-800 text-[10px] font-mono font-bold">
                  <button
                    onClick={() => setSettingsTab("calibration")}
                    className={cn(
                      "px-3 py-1 rounded-lg transition-all flex items-center gap-1.5",
                      settingsTab === "calibration"
                        ? "bg-zinc-800 text-white shadow"
                        : "text-zinc-400 hover:text-white"
                    )}
                  >
                    <Settings className="size-3" /> Voice & Audio
                  </button>
                  <button
                    onClick={() => setSettingsTab("leaderboard")}
                    className={cn(
                      "px-3 py-1 rounded-lg transition-all flex items-center gap-1.5",
                      settingsTab === "leaderboard"
                        ? "bg-indigo-600 text-white shadow"
                        : "text-zinc-400 hover:text-white"
                    )}
                  >
                    <Trophy className="size-3 text-amber-400" /> Leaderboard & ELO
                  </button>
                </div>
              )}

              <button
                onClick={() => setShowSettings(!showSettings)}
                className="text-[10px] font-bold text-white hover:text-zinc-350 cursor-pointer transition-colors duration-200 px-3 py-1.5 bg-zinc-950 border border-zinc-900 rounded-lg hover:border-zinc-800 shadow-md uppercase tracking-wider"
              >
                {showSettings ? t("hide_settings") : t("show_settings")}
              </button>
            </div>
          </div>

          {(!showSettings || settingsTab === "calibration") && (
            <div className="flex flex-col gap-2">
              <label className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                <Languages className="size-3.5 text-zinc-400" /> {t("language")}
              </label>
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="bg-zinc-950 text-zinc-100 text-xs rounded-xl p-3 border border-zinc-900 focus:border-zinc-700 focus:ring-1 focus:ring-zinc-800 outline-none cursor-pointer hover:bg-zinc-900 transition-all font-semibold"
              >
                {interviewLanguages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name} {!lang.neuralTTS && "(Browser Voice)"}
                  </option>
                ))}
              </select>
              {!currentLangConfig.neuralTTS && (
                <p className="text-[10px] text-amber-400/80 font-semibold leading-relaxed">
                  This language uses your browser/OS built-in voice for the interviewer. For best
                  results, install the {currentLangConfig.name.split(" ")[0]} voice in your system
                  settings.
                </p>
              )}
            </div>
          )}

          <AnimatePresence>
            {showSettings && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
                className="mt-2 border-t border-zinc-900 pt-4 overflow-hidden"
              >
                {settingsTab === "leaderboard" ? (
                  <EloLeaderboard currentUserId={userId} />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                        <Brain className="size-3.5 text-zinc-400" /> {t("model")}
                      </label>
                      <select
                        value={selectedModel}
                        onChange={(e) => setSelectedModel(e.target.value)}
                        className="bg-zinc-950 text-zinc-100 text-xs rounded-xl p-3 border border-zinc-900 focus:border-zinc-700 focus:ring-1 focus:ring-zinc-800 outline-none cursor-pointer hover:bg-zinc-900 transition-all font-semibold"
                      >
                        <option value="openai/gpt-oss-20b">GPT-OSS 20B (Free)</option>
                        <option
                          value="openai/gpt-oss-120b"
                          disabled={userTier === "freemium"}
                        >
                          GPT-OSS 120B {userTier === "freemium" ? "(Premium Only)" : "(Pro)"}
                        </option>
                      </select>
                      <span className="text-[9px] text-emerald-500/80 font-medium leading-tight mt-1">
                        ⚡ Ultra-fast Groq API engine. Instant sub-second response times.
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                        <Volume2 className="size-3.5 text-zinc-400" /> {t("voice")}
                      </label>
                      <select
                        value={selectedVoice}
                        onChange={(e) => setSelectedVoice(e.target.value)}
                        className="bg-zinc-950 text-zinc-100 text-xs rounded-xl p-3 border border-zinc-900 focus:border-zinc-700 focus:ring-1 focus:ring-zinc-800 outline-none cursor-pointer hover:bg-zinc-900 transition-all font-semibold"
                      >
                        {selectedLanguage === "ar-SA" ? (
                          <>
                            <option value="groq-noura">Noura (Female - Free)</option>
                            <option value="groq-abdullah" disabled={userTier === "freemium"}>
                              Abdullah {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                            <option value="groq-aisha" disabled={userTier === "freemium"}>
                              Aisha {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                            <option value="groq-fahad" disabled={userTier === "freemium"}>
                              Fahad {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                            <option value="groq-sultan" disabled={userTier === "freemium"}>
                              Sultan {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                            <option value="groq-lulwa" disabled={userTier === "freemium"}>
                              Lulwa {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                          </>
                        ) : (
                          <>
                            <option value="groq-autumn">Autumn (Female - Free)</option>
                            <option value="groq-diana" disabled={userTier === "freemium"}>
                              Diana {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                            <option value="groq-hannah" disabled={userTier === "freemium"}>
                              Hannah {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                            <option value="groq-austin" disabled={userTier === "freemium"}>
                              Austin {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                            <option value="groq-daniel" disabled={userTier === "freemium"}>
                              Daniel {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                            <option value="groq-troy" disabled={userTier === "freemium"}>
                              Troy {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                            </option>
                          </>
                        )}
                        <option value="local">Local Browser Synthesis (Free)</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                        <Mic className="size-3.5 text-zinc-400" /> Speech-to-Text (STT)
                      </label>
                      <select
                        value={selectedStt}
                        onChange={(e) => setSelectedStt(e.target.value as any)}
                        className="bg-zinc-950 text-zinc-100 text-xs rounded-xl p-3 border border-zinc-900 focus:border-zinc-700 focus:ring-1 focus:ring-zinc-800 outline-none cursor-pointer hover:bg-zinc-900 transition-all font-semibold"
                      >
                        <option value="browser">Browser Web Speech (Free)</option>
                        <option value="whisper-turbo" disabled={userTier === "freemium"}>
                          Whisper Large V3 Turbo{" "}
                          {userTier === "freemium" ? "(Premium Only)" : "(Premium)"}
                        </option>
                        <option
                          value="whisper-v3"
                          disabled={userTier === "freemium" || userTier === "premium"}
                        >
                          Whisper Large V3{" "}
                          {userTier === "freemium" || userTier === "premium"
                            ? "(Pro Only)"
                            : "(Pro)"}
                        </option>
                      </select>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </>
  );
}
