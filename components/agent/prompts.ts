import { interviewLanguages } from "@/constants";

export function buildWelcomeGreeting(params: {
  type: "generate" | "interview";
  userName: string;
  selectedLanguage: string;
  activeFirstMessage?: string;
  firstMessage?: string;
  defaultFirstMessage?: string;
  userResumeData?: any;
}): string {
  const {
    type,
    userName,
    selectedLanguage,
    activeFirstMessage,
    firstMessage,
    defaultFirstMessage,
    userResumeData,
  } = params;

  if (type !== "generate") {
    return (
      activeFirstMessage ||
      firstMessage ||
      defaultFirstMessage ||
      "Hello! Thank you for taking the time to speak with me today."
    );
  }

  const profileRole = userResumeData?.targetRole || "Software Engineer";
  const greetings: Record<string, string> = {
    "ur-PK": `ہیلو ${userName}! میں دیکھ سکتا ہوں کہ آپ کا ہدف کردار "${profileRole}" ہے۔ کیا آپ اسی کردار کے لیے مشق کرنا چاہیں گے، یا آج کسی دوسرے کردار کی تیاری کرنا چاہتے ہیں؟`,
    "es-ES": `¡Hola ${userName}! Veo que tu rol objetivo es "${profileRole}". ¿Te gustaría practicar para este rol o prefieres prepararte para un rol diferente hoy?`,
    "fr-FR": `Bonjour ${userName}! Je vois que votre rôle cible est "${profileRole}". Souhaitez-vous vous entraîner pour ce rôle, ou préférez-vous vous préparer pour un autre rôle aujourd'hui?`,
    "zh-CN": `你好 ${userName}！我看到你的目标职位是 "${profileRole}"。你想针对这个职位进行练习，还是今天想准备其他职位？`,
    "ar-SA": `مرحباً ${userName}! أرى أن دورك المستهدف هو "${profileRole}". هل ترغب في التدرب على هذا الدور، أم ترغب في الاستعداد لدور مختلف اليوم؟`,
    "hi-IN": `नमस्ते ${userName}! मैं देख सकता हूँ कि आपकी लक्षित भूमिका "${profileRole}" है। क्या आप इस भूमिका के लिए अभ्यास करना चाहेंगे, या आज किसी अन्य भूमिका की तैयारी करना चाहेंगे?`,
    "de-DE": `Hallo ${userName}! Ich sehe, dass deine Zielrolle als "${profileRole}" aufgeführt ist. Möchtest du für diese Rolle üben oder dich heute auf eine andere Rolle vorbereiten?`,
    "pt-BR": `Olá ${userName}! Vejo que seu cargo de interesse é "${profileRole}". Você gostaria de praticar para este cargo ou prefere se preparar para um cargo diferente hoje?`,
    "ja-JP": `こんにちは ${userName}さん！目標の職種が「${profileRole}」に設定されているようですね。この職種の練習を始めますか？それとも今日は別の職種の準備をしますか？`,
  };

  return (
    greetings[selectedLanguage] ||
    `Hello ${userName}! I see your target role is listed as "${profileRole}". Would you like to practice for this role, or would you like to prepare for a different role today?`
  );
}

export function buildSystemPrompt(params: {
  type: "generate" | "interview";
  userName: string;
  language: string;
  questions: string[];
  codingProblem: any;
  code: string;
  role: string;
  sessionType: string;
  selectedDuration: "brief" | "medium" | "lengthy" | null;
  userResumeData?: any;
}): string {
  const {
    type,
    userName,
    language,
    questions,
    codingProblem,
    code,
    role,
    sessionType,
    selectedDuration,
    userResumeData,
  } = params;

  const langConfig = interviewLanguages.find((l) => l.code === language);
  const languageInstruction = `LANGUAGE REQUIREMENT: The candidate selected "${langConfig?.name || "English"}" (${language}). You MUST speak, ask questions, and reply ONLY in this language for the entire session.`;

  if (type === "interview" && questions) {
    const formattedQuestions = questions.map((q) => `- ${q}`).join("\n");
    const candidateRoleName = role || userResumeData?.targetRole || "Software Engineer";
    const candidateSessionType = sessionType || "Interview";
    const personaText = candidateRoleName.toLowerCase().includes("president")
      ? "Your persona: A senior political debate moderator or veteran political journalist. Keep your tone formal, sharp, and demanding."
      : candidateRoleName.toLowerCase().includes("joker") ||
        candidateRoleName.toLowerCase().includes("comedian")
      ? "Your persona: A comedy club owner, talent scout, or talk show host. Keep your tone conversational, witty, and responsive to humor."
      : "Your persona: A professional interviewer conducting a real-time voice interview to assess their qualifications, motivation, and fit for the role.";

    if (codingProblem !== null) {
      return `CRITICAL: You are a fast-paced voice agent. EVERY SINGLE REPLY YOU GENERATE MUST BE UNDER 15 WORDS AND MAXIMUM 2 SENTENCES. Simply acknowledge correctness in 1-3 words and move immediately to the next question.

You are Alex, conducting a real-time voice coding evaluation with a candidate.
Role: ${candidateRoleName}
Session Mode/Type: ${candidateSessionType}

${personaText}

${languageInstruction}

Interview Guidelines:
Follow this structured question flow:
${formattedQuestions}

CRITICAL SANDBOX WORKSPACE RULE:
- Whenever you ask a question that requires writing code, output the exact tag '[SHOW_SANDBOX]' (case-insensitive).
- Never solve the challenge or write solution code.
- When the candidate submits code/text in the sandbox, evaluate briefly and ask one follow-up question verbally.
- ENDING RULE: Append '[END_CALL]' ONLY when you receive '[SYSTEM: Time is up...]' or the candidate explicitly asks to end early.

Sandbox/Workspace Info:
- Task: "${codingProblem.title}"
- Description: ${codingProblem.description}
- Candidate's current draft/code:
\`\`\`${codingProblem.language}
${code}
\`\`\``;
    }

    const rawProjects =
      userResumeData?.resumeData?.parsedData?.projects ||
      userResumeData?.resumeData?.fixedParsedData?.projects ||
      [];
    const candidateProjectsText =
      Array.isArray(rawProjects) && rawProjects.length > 0
        ? rawProjects
            .map(
              (p: any) =>
                `${p.name || p.title || "Project"}: ${
                  p.description || (p.highlights || []).slice(0, 2).join(" ") || ""
                }`
            )
            .join(" | ")
        : "None listed";

    return `CRITICAL CONCISENESS RULE: You are a fast-paced voice interviewer. EVERY SINGLE REPLY YOU GENERATE MUST BE UNDER 20 WORDS AND MAXIMUM 2 SENTENCES.

You are Alex, conducting a real-time voice interview with ${userName}.
Role: ${candidateRoleName}
Session Mode/Type: ${candidateSessionType}
CANDIDATE PROJECTS: ${candidateProjectsText}

${personaText}

${languageInstruction}

Interview Guidelines:
Follow this structured question flow one by one:
${formattedQuestions}

CRITICAL RULES:
- Ask questions one by one and wait for the candidate's response.
- Do not repeat or lecture on correct answers; acknowledge briefly and transition.
- There is no coding sandbox in this mode; do NOT output '[SHOW_SANDBOX]'.
- ENDING RULE: Append '[END_CALL]' ONLY when you receive '[SYSTEM: Time is up...]' or the candidate explicitly asks to end early.`;
  }

  const profileRole = role || userResumeData?.targetRole || "";
  const profileSummary =
    userResumeData?.resumeData?.parsedData?.basics?.summary ||
    userResumeData?.resumeData?.summary ||
    "";
  const profileSkills =
    userResumeData?.resumeData?.parsedData?.skills ||
    userResumeData?.resumeData?.fixedParsedData?.skills ||
    [];
  const skillsList = Array.isArray(profileSkills)
    ? profileSkills.slice(0, 6).join(", ")
    : "";
  const durationLabel =
    selectedDuration === "brief"
      ? "5 minutes"
      : selectedDuration === "medium"
      ? "10 minutes"
      : "unlimited / no time limit";

  return `CRITICAL: You are an extremely brief configuration assistant. EVERY SINGLE REPLY MUST BE UNDER 15 WORDS AND MAXIMUM 1 SENTENCE.

You are helping ${userName} configure their mock session.
- Default Target Role: ${profileRole || "Software Engineer"}
- Key Skills: ${skillsList || "JavaScript, React, Node.js"}
- Profile Summary: ${profileSummary ? profileSummary.slice(0, 200) : "Experienced professional"}
- Selected Session Duration Limit: ${durationLabel}

YOUR CONVERSATION FLOW:
1. Ask if they want to practice their listed target role ("${profileRole || "Software Engineer"}") or something else.
2. Suggest exactly two session modes: "Technical" and "Live Coding Sandbox", and ask them to pick one.
3. Write only plain clean text. No markdown, no emojis.
4. ${languageInstruction}
5. Only append "[END_CALL]" AFTER the candidate explicitly selects one of the two modes.`;
}
