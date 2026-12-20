"use client";

import { useRef, useState } from "react";
import { logger } from "@/lib/logger";

interface UseSpeechQueueProps {
  effectiveVoice: string;
  languageRef: React.MutableRefObject<string>;
  isCallActiveRef: React.MutableRefObject<boolean>;
  onSpeechFinished: () => void;
}

export function useSpeechQueue({
  effectiveVoice,
  languageRef,
  isCallActiveRef,
  onSpeechFinished,
}: UseSpeechQueueProps) {
  const [isSpeaking, _setIsSpeaking] = useState(false);
  const isSpeakingRef = useRef(false);
  const setIsSpeaking = (val: boolean) => {
    isSpeakingRef.current = val;
    _setIsSpeaking(val);
  };

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechQueueRef = useRef<string[]>([]);
  const isSpeakingActiveRef = useRef<boolean>(false);
  const streamCompletedRef = useRef<boolean>(false);
  const sentenceBufferRef = useRef<string>("");
  const accumulatedTextRef = useRef<string>("");
  const localSpeechQueueCountRef = useRef<number>(0);
  const localSpeechFinishedCountRef = useRef<number>(0);

  const pickBrowserVoice = (voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null => {
    if (typeof window === "undefined" || !voices || voices.length === 0) return null;
    const lang = languageRef.current.toLowerCase();
    const langBase = lang.split("-")[0];
    return (
      voices.find((v) => v.lang.toLowerCase() === lang) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langBase)) ||
      null
    );
  };

  const stopTTSPlayback = () => {
    speechQueueRef.current = [];
    isSpeakingActiveRef.current = false;
    streamCompletedRef.current = false;
    sentenceBufferRef.current = "";
    localSpeechQueueCountRef.current = 0;
    localSpeechFinishedCountRef.current = 0;

    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {}
      audioRef.current = null;
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const playLocalSpeechChunk = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (localSpeechQueueCountRef.current === 0) {
      localSpeechFinishedCountRef.current = 0;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = languageRef.current;
    utterance.rate = 1.05;

    const matchVoice = pickBrowserVoice(window.speechSynthesis.getVoices());
    if (matchVoice) utterance.voice = matchVoice;

    const handleDone = () => {
      localSpeechFinishedCountRef.current++;
      if (
        streamCompletedRef.current &&
        localSpeechFinishedCountRef.current === localSpeechQueueCountRef.current
      ) {
        localSpeechQueueCountRef.current = 0;
        localSpeechFinishedCountRef.current = 0;
        onSpeechFinished();
      }
    };

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = handleDone;
    utterance.onerror = handleDone;

    localSpeechQueueCountRef.current++;
    window.speechSynthesis.speak(utterance);
  };

  const speakSentenceFallback = (text: string): Promise<void> => {
    return new Promise((resolve) => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        if (audioRef.current) {
          try {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
          } catch {}
          audioRef.current = null;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = languageRef.current;
        utterance.rate = 1.05;

        const voices = window.speechSynthesis.getVoices();
        let matchVoice = pickBrowserVoice(voices);
        if (!matchVoice && voices.length > 0) {
          matchVoice =
            voices.find(
              (v) =>
                v.name.toLowerCase().includes("female") ||
                v.name.toLowerCase().includes("zira")
            ) || voices[0];
        }
        if (matchVoice) utterance.voice = matchVoice;

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => {
          setIsSpeaking(false);
          resolve();
        };
        utterance.onerror = (e) => {
          logger.error("Local synth error:", e);
          setIsSpeaking(false);
          resolve();
        };

        window.speechSynthesis.speak(utterance);
      } else {
        resolve();
      }
    });
  };

  const speakSentence = (text: string): Promise<void> => {
    return new Promise((resolve) => {
      const cleanText = text
        .replace(/\[END[-_ ]?CALL\]/gi, "")
        .replace(/\[SHOW[-_ ]?SANDBOX\]/gi, "")
        .replace(/[*#_`~[\]]/g, "")
        .trim();
      const hasSpeakableContent = /[\p{L}\p{N}]/u.test(cleanText);
      if (!cleanText || !hasSpeakableContent) {
        resolve();
        return;
      }

      if (effectiveVoice === "local") {
        speakSentenceFallback(cleanText).then(resolve);
        return;
      }

      const voiceName = effectiveVoice.startsWith("groq-")
        ? effectiveVoice.substring(5)
        : effectiveVoice;

      fetch("/api/meow/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleanText,
          voice: voiceName,
          language: languageRef.current,
        }),
      })
        .then(async (response) => {
          if (!response.ok) {
            const errBody = await response.text();
            throw new Error(`TTS API error: ${response.status} - ${errBody}`);
          }
          return response.blob();
        })
        .then((blob) => {
          if (!isCallActiveRef.current) {
            resolve();
            return;
          }

          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
          }

          const audioUrl = URL.createObjectURL(blob);
          const audio = new Audio(audioUrl);
          audioRef.current = audio;

          audio.addEventListener("ended", () => {
            URL.revokeObjectURL(audioUrl);
            audioRef.current = null;
            setIsSpeaking(false);
            resolve();
          });

          audio.addEventListener("error", (e) => {
            logger.error("[useSpeechQueue] Audio element error:", e);
            URL.revokeObjectURL(audioUrl);
            audioRef.current = null;
            speakSentenceFallback(cleanText).then(resolve);
          });

          audio.addEventListener("playing", () => setIsSpeaking(true));

          audio.play().catch((playErr) => {
            logger.warn("[useSpeechQueue] Autoplay blocked, falling back:", playErr);
            URL.revokeObjectURL(audioUrl);
            speakSentenceFallback(cleanText).then(resolve);
          });
        })
        .catch((err) => {
          logger.error("[useSpeechQueue] TTS workflow failed:", err);
          speakSentenceFallback(cleanText).then(resolve);
        });
    });
  };

  const processSpeechQueue = async () => {
    if (isSpeakingActiveRef.current) return;

    if (speechQueueRef.current.length === 0) {
      setIsSpeaking(false);
      if (streamCompletedRef.current) {
        onSpeechFinished();
      }
      return;
    }

    const nextSentence = speechQueueRef.current.shift()!;
    isSpeakingActiveRef.current = true;

    try {
      await speakSentence(nextSentence);
    } catch (e) {
      logger.error("Queue speech sentence error:", e);
    } finally {
      isSpeakingActiveRef.current = false;
      processSpeechQueue();
    }
  };

  const queueSpeechChunk = (text: string) => {
    const cleanText = text
      .replace(/\[END[-_ ]?CALL\]/gi, "")
      .replace(/\[SHOW[-_ ]?SANDBOX\]/gi, "")
      .replace(/[*#_`~[\]]/g, "")
      .trim();
    const hasSpeakableContent = /[\p{L}\p{N}]/u.test(cleanText);
    if (!cleanText || !hasSpeakableContent) {
      if (effectiveVoice === "local") {
        if (
          streamCompletedRef.current &&
          localSpeechFinishedCountRef.current === localSpeechQueueCountRef.current
        ) {
          localSpeechQueueCountRef.current = 0;
          localSpeechFinishedCountRef.current = 0;
          onSpeechFinished();
        }
      } else if (
        streamCompletedRef.current &&
        speechQueueRef.current.length === 0 &&
        !isSpeakingActiveRef.current
      ) {
        onSpeechFinished();
      }
      return;
    }

    if (effectiveVoice === "local") {
      playLocalSpeechChunk(cleanText);
    } else {
      speechQueueRef.current.push(cleanText);
      processSpeechQueue();
    }
  };

  return {
    isSpeaking,
    setIsSpeaking,
    isSpeakingRef,
    audioRef,
    speechQueueRef,
    isSpeakingActiveRef,
    streamCompletedRef,
    sentenceBufferRef,
    accumulatedTextRef,
    localSpeechQueueCountRef,
    localSpeechFinishedCountRef,
    stopTTSPlayback,
    speakSentence,
    processSpeechQueue,
    queueSpeechChunk,
  };
}
