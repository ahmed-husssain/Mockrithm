"use client";

import { useRef } from "react";
import { logger } from "@/lib/logger";

interface UseMediaRecorderProps {
  selectedSttRef: React.MutableRefObject<string>;
  languageRef: React.MutableRefObject<string>;
  isCallActiveRef: React.MutableRefObject<boolean>;
  isProcessingRef: React.MutableRefObject<boolean>;
  isSpeakingRef: React.MutableRefObject<boolean>;
  isGreetingRef: React.MutableRefObject<boolean>;
  turnStartRef: React.MutableRefObject<number | null>;
  setLastMessage: (msg: string) => void;
  onSpeechCaptured: (text: string) => void;
  onUserInterruptTTS: () => void;
  onCheckCodingInactivity: () => number;
}

export function useMediaRecorder({
  selectedSttRef,
  languageRef,
  isCallActiveRef,
  isProcessingRef,
  isSpeakingRef,
  isGreetingRef,
  turnStartRef,
  setLastMessage,
  onSpeechCaptured,
  onUserInterruptTTS,
  onCheckCodingInactivity,
}: UseMediaRecorderProps) {
  const SpeechRecognition =
    typeof window !== "undefined"
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isListeningRef = useRef<boolean>(false);
  const submittedThisTurnRef = useRef<boolean>(false);
  const submittedTextRef = useRef<string>("");

  const mediaRecorderRef = useRef<any>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const vadIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const stopWhisperRecordingOnly = () => {
    isListeningRef.current = false;
    if (vadIntervalRef.current) {
      clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch {}
      audioContextRef.current = null;
    }
  };

  const resumeListeningAfterSpeech = () => {
    if (!isCallActiveRef.current) return;
    setTimeout(() => {
      if (isCallActiveRef.current && !isProcessingRef.current && !isSpeakingRef.current) {
        startListening();
      }
    }, 250);
  };

  const stopWhisperRecordingAndTranscribe = async () => {
    if (submittedThisTurnRef.current) return;
    submittedThisTurnRef.current = true;
    isListeningRef.current = false;
    isProcessingRef.current = true;

    setLastMessage("Transcribing audio...");
    stopWhisperRecordingOnly();

    setTimeout(async () => {
      if (audioChunksRef.current.length === 0) {
        isProcessingRef.current = false;
        resumeListeningAfterSpeech();
        return;
      }

      const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
      if (audioBlob.size < 4000) {
        isProcessingRef.current = false;
        resumeListeningAfterSpeech();
        return;
      }

      const formData = new FormData();
      formData.append("file", audioBlob);
      const modelId =
        selectedSttRef.current === "whisper-v3"
          ? "whisper-large-v3"
          : "whisper-large-v3-turbo";
      formData.append("model", modelId);
      formData.append("language", languageRef.current);

      try {
        const res = await fetch("/api/meow/stt", { method: "POST", body: formData });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(`STT API error ${res.status}: ${JSON.stringify(errBody)}`);
        }

        const data = await res.json();
        const text = data.text || "";
        const cleaned = text
          .trim()
          .toLowerCase()
          .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "");
        const hallucinations = [
          "thank you",
          "thank you very much",
          "thanks for watching",
          "you",
          "bye",
          "go",
        ];

        if (text.trim().length > 1 && !hallucinations.includes(cleaned)) {
          onSpeechCaptured(text);
        } else {
          isProcessingRef.current = false;
          resumeListeningAfterSpeech();
        }
      } catch (err: any) {
        logger.error("[useMediaRecorder] Whisper transcription failed:", err);
        setLastMessage("Transcription failed. Reconnecting microphone...");
        isProcessingRef.current = false;
        setTimeout(() => resumeListeningAfterSpeech(), 1500);
      }
    }, 150);
  };

  const startWhisperRecording = async () => {
    stopWhisperRecordingOnly();
    isListeningRef.current = true;
    submittedThisTurnRef.current = false;
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      audioStreamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.ondataavailable = (event: any) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      mediaRecorder.start(250);
      turnStartRef.current = Date.now();

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        const audioCtx = new AudioContextClass();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        analyserRef.current = analyser;
        source.connect(analyser);

        const dataArray = new Float32Array(analyser.fftSize);
        let lastSpeechTime = 0;
        let hasSpoken = false;
        let consecutiveSpeechFrames = 0;

        vadIntervalRef.current = setInterval(() => {
          if (!isListeningRef.current || submittedThisTurnRef.current) return;
          analyser.getFloatTimeDomainData(dataArray);
          let sumSquares = 0;
          for (let i = 0; i < dataArray.length; i++) sumSquares += dataArray[i] * dataArray[i];
          const rms = Math.sqrt(sumSquares / dataArray.length);

          if (rms > 0.015) {
            consecutiveSpeechFrames++;
            if (consecutiveSpeechFrames >= 3) {
              lastSpeechTime = Date.now();
              if (!hasSpoken) hasSpoken = true;
            }
          } else {
            consecutiveSpeechFrames = 0;
          }

          if (hasSpoken && Date.now() - lastSpeechTime > 2200) {
            stopWhisperRecordingAndTranscribe();
          }
        }, 100);
      }
    } catch (err) {
      logger.error("[useMediaRecorder] Failed to initialize microphone:", err);
      isListeningRef.current = false;
    }
  };

  const startListening = () => {
    if (isSpeakingRef.current || isProcessingRef.current || isGreetingRef.current) return;

    if (selectedSttRef.current !== "browser") {
      startWhisperRecording();
      return;
    }

    if (!SpeechRecognition) {
      logger.error("[useMediaRecorder] SpeechRecognition API is not supported.");
      return;
    }

    if (isListeningRef.current) return;
    isListeningRef.current = true;
    submittedThisTurnRef.current = false;
    turnStartRef.current = Date.now();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.abort();
      } catch {}
    }

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = languageRef.current;

    let finalTranscript = "";
    let interimTranscript = "";

    const submitCapturedSpeech = (text: string) => {
      if (recognitionRef.current !== rec) return;
      if (!isCallActiveRef.current || isProcessingRef.current) return;
      if (submittedThisTurnRef.current) return;

      submittedThisTurnRef.current = true;
      isListeningRef.current = false;
      onSpeechCaptured(text);
    };

    rec.onstart = () => {
      isListeningRef.current = true;
    };

    rec.onerror = (event: any) => {
      if (recognitionRef.current !== rec) return;
      isListeningRef.current = false;
      if (event.error === "not-allowed") return;
      if (isCallActiveRef.current && !isProcessingRef.current && !isSpeakingRef.current && !submittedThisTurnRef.current) {
        setTimeout(() => {
          if (isCallActiveRef.current && !isProcessingRef.current && !isSpeakingRef.current && !submittedThisTurnRef.current) {
            startListening();
          }
        }, 300);
      }
    };

    rec.onresult = (event: any) => {
      if (recognitionRef.current !== rec) return;
      if (!isCallActiveRef.current || isProcessingRef.current || submittedThisTurnRef.current) return;

      interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + " ";
        } else {
          interimTranscript += transcript;
        }
      }

      const displayText = (finalTranscript + interimTranscript).trim();
      if (displayText.length > 0) {
        setLastMessage(displayText);
        if (isSpeakingRef.current && !isGreetingRef.current) {
          onUserInterruptTTS();
        }
      }

      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

      const cleanEnd = displayText.toLowerCase();
      const fillerEndings = ["um", "uh", "er", "ah", "like", "so", "and", "but", "well", "hmm", "you know", "basically", "actually"];
      const endsWithFiller = fillerEndings.some((f) => cleanEnd.endsWith(` ${f}`) || cleanEnd === f);
      const isCurrentlyCoding = onCheckCodingInactivity() < 5000;
      const silenceThreshold = isCurrentlyCoding ? 15000 : endsWithFiller ? 5000 : 2800;

      if (displayText.length > 0) {
        silenceTimerRef.current = setTimeout(() => {
          submitCapturedSpeech(displayText);
          try {
            rec.stop();
          } catch {}
        }, silenceThreshold);
      }
    };

    rec.onend = () => {
      if (recognitionRef.current !== rec) return;
      isListeningRef.current = false;
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (submittedThisTurnRef.current || isSpeakingRef.current || isProcessingRef.current) return;

      const capturedText = (finalTranscript + interimTranscript).trim();
      if (capturedText.length === 0) {
        if (isCallActiveRef.current) {
          setTimeout(() => {
            if (isCallActiveRef.current && !isProcessingRef.current && !isSpeakingRef.current) {
              startListening();
            }
          }, 150);
        }
        return;
      }
      submitCapturedSpeech(capturedText);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      isListeningRef.current = false;
    }
  };

  return {
    recognitionRef,
    silenceTimerRef,
    isListeningRef,
    submittedThisTurnRef,
    submittedTextRef,
    startListening,
    stopWhisperRecordingOnly,
    resumeListeningAfterSpeech,
  };
}
