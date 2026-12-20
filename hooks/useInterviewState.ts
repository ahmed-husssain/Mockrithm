"use client";

import { useEffect, useRef, useState } from "react";
import { CallStatus, SavedMessage, StarChecklist } from "@/components/agent/types";

interface UseInterviewStateProps {
  propType: "generate" | "interview";
  propQuestions?: string[];
  propCodingProblem?: any;
  propInterviewId?: string;
  propFeedbackId?: string;
  propRole?: string;
  propSessionType?: string;
  firstMessage?: string;
}

export function useInterviewState({
  propType,
  propQuestions,
  propCodingProblem,
  propInterviewId,
  propFeedbackId,
  propRole,
  propSessionType,
  firstMessage,
}: UseInterviewStateProps) {
  const [activeType, setActiveType] = useState<"generate" | "interview">(propType);
  const [activeQuestions, setActiveQuestions] = useState<string[]>(propQuestions || []);
  const [activeCodingProblem, setActiveCodingProblem] = useState<any>(propCodingProblem || null);
  const [activeInterviewId, setActiveInterviewId] = useState<string | null>(propInterviewId || null);
  const [activeFeedbackId, setActiveFeedbackId] = useState<string | null>(propFeedbackId || null);
  const [activeRole, setActiveRole] = useState<string>(propRole || "");
  const [activeSessionType, setActiveSessionType] = useState<string>(propSessionType || "");
  const [activeFirstMessage, setActiveFirstMessage] = useState<string>(firstMessage || "");

  const typeRef = useRef(activeType);
  const questionsRef = useRef(activeQuestions);
  const codingProblemRef = useRef(activeCodingProblem);
  const roleRef = useRef(activeRole);
  const sessionTypeRef = useRef(activeSessionType);

  useEffect(() => { typeRef.current = activeType; }, [activeType]);
  useEffect(() => { questionsRef.current = activeQuestions; }, [activeQuestions]);
  useEffect(() => { codingProblemRef.current = activeCodingProblem; }, [activeCodingProblem]);
  useEffect(() => { roleRef.current = activeRole; }, [activeRole]);
  useEffect(() => { sessionTypeRef.current = activeSessionType; }, [activeSessionType]);

  const [callStatus, setCallStatus] = useState<CallStatus>(CallStatus.INACTIVE);
  const [messages, _setMessages] = useState<SavedMessage[]>([]);
  const messagesRef = useRef<SavedMessage[]>([]);
  const setMessages = (updater: SavedMessage[] | ((prev: SavedMessage[]) => SavedMessage[])) => {
    _setMessages((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      messagesRef.current = next;
      return next;
    });
  };

  const [lastMessage, setLastMessage] = useState<string>("");
  const [showDurationModal, setShowDurationModal] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState<"brief" | "medium" | "lengthy" | null>(null);
  const selectedDurationRef = useRef<"brief" | "medium" | "lengthy" | null>(null);
  useEffect(() => { selectedDurationRef.current = selectedDuration; }, [selectedDuration]);

  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isTimerEndingRef = useRef(false);
  const isGreetingRef = useRef(false);
  const [isGeneratingFeedback, setIsGeneratingFeedback] = useState(false);

  const [code, setCode] = useState("");
  const codeRef = useRef(code);
  useEffect(() => { codeRef.current = code; }, [code]);

  const [showSandbox, setShowSandbox] = useState(!!propCodingProblem);
  const [isCodingStuck, setIsCodingStuck] = useState(false);
  const lastCodeTypedRef = useRef<number>(Date.now());

  useEffect(() => {
    if (activeCodingProblem) {
      setCode("");
      setShowSandbox(true);
    } else {
      setCode("");
      setShowSandbox(false);
    }
  }, [activeCodingProblem]);

  useEffect(() => {
    if (callStatus !== CallStatus.ACTIVE || !activeCodingProblem || !showSandbox) return;
    lastCodeTypedRef.current = Date.now();
    setIsCodingStuck(false);

    const interval = setInterval(() => {
      if (Date.now() - lastCodeTypedRef.current > 60000) {
        setIsCodingStuck(true);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [callStatus, activeCodingProblem, showSandbox]);

  const handleCodeChange = (newVal: string) => {
    setCode(newVal);
    lastCodeTypedRef.current = Date.now();
    setIsCodingStuck(false);
  };

  const [starChecklist, setStarChecklist] = useState<StarChecklist>({
    situation: false,
    task: false,
    action: false,
    result: false,
    hasMetrics: false,
    feedback: "Begin answering the behavioral questions to start analysis.",
  });

  const userWPMsRef = useRef<number[]>([]);
  const interviewCodesRef = useRef<Record<string, string>>({});
  const hasSubmittedCurrentCodeRef = useRef(false);
  const fillerCountsRef = useRef<Record<string, number>>({
    like: 0,
    um: 0,
    uh: 0,
    hmm: 0,
    so: 0,
    actually: 0,
    basically: 0,
  });
  const turnStartRef = useRef<number | null>(null);
  const isProcessingRef = useRef<boolean>(false);
  const isCallActiveRef = useRef<boolean>(false);

  return {
    activeType, setActiveType,
    activeQuestions, setActiveQuestions,
    activeCodingProblem, setActiveCodingProblem,
    activeInterviewId, setActiveInterviewId,
    activeFeedbackId, setActiveFeedbackId,
    activeRole, setActiveRole,
    activeSessionType, setActiveSessionType,
    activeFirstMessage, setActiveFirstMessage,
    typeRef, questionsRef, codingProblemRef, roleRef, sessionTypeRef,
    callStatus, setCallStatus,
    messages, setMessages, messagesRef,
    lastMessage, setLastMessage,
    showDurationModal, setShowDurationModal,
    selectedDuration, setSelectedDuration, selectedDurationRef,
    timerSecondsLeft, setTimerSecondsLeft, timerIntervalRef,
    isTimerEndingRef, isGreetingRef,
    isGeneratingFeedback, setIsGeneratingFeedback,
    code, setCode, codeRef, handleCodeChange,
    showSandbox, setShowSandbox,
    isCodingStuck,
    starChecklist, setStarChecklist,
    userWPMsRef, interviewCodesRef, hasSubmittedCurrentCodeRef,
    fillerCountsRef, turnStartRef,
    isProcessingRef, isCallActiveRef,
  };
}
