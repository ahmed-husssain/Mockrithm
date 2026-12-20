"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Code, Lightbulb, Sparkles, CheckCircle2 } from "lucide-react";
import { MonacoSandbox } from "@/components/interview/MonacoSandbox";
import { Button } from "@/components/ui/button";
import { CallStatus } from "@/components/agent/types";

interface CodingSandboxProps {
  codingProblem: any;
  showSandbox: boolean;
  code: string;
  onCodeChange: (val: string) => void;
  callStatus: CallStatus;
  isCodingStuck: boolean;
  onRequestHint: () => void;
  onCheckSolution: () => void;
  t: (key: string) => string;
}

export function CodingSandbox({
  codingProblem,
  showSandbox,
  code,
  onCodeChange,
  callStatus,
  isCodingStuck,
  onRequestHint,
  onCheckSolution,
  t,
}: CodingSandboxProps) {
  if (!codingProblem || !showSandbox) return null;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="lg:col-span-6 flex flex-col gap-3.5 p-4.5 backdrop-blur-2xl bg-zinc-950/20 rounded-2xl border border-zinc-900 shadow-2xl w-full relative overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-zinc-900 pb-2.5 font-mono">
        <h3 className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase flex items-center gap-2">
          <Code className="size-4.5 text-zinc-300" />
          {codingProblem.language === "latex"
            ? "LaTeX Equation Editor"
            : codingProblem.language === "markdown"
            ? "Markdown Essay Editor"
            : codingProblem.language === "text"
            ? "Writing Sandbox"
            : "Coding Workspace IDE"}
        </h3>
        <span className="bg-zinc-900 border border-zinc-850 text-zinc-300 font-mono text-[9px] px-3 py-1 rounded font-bold uppercase tracking-wider shadow-inner">
          {codingProblem.language.toUpperCase()}
        </span>
      </div>

      <div className="flex flex-col gap-0 relative">
        <div className="flex px-4 py-2.5 border border-zinc-900 rounded-t-xl text-[9px] text-zinc-500 font-semibold flex-row justify-between items-center bg-zinc-950/60 shadow-md">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500/40" />
            <span className="w-2 h-2 rounded-full bg-amber-500/40" />
            <span className="w-2 h-2 rounded-full bg-zinc-300/40" />
            <span className="ml-2 text-zinc-400 font-bold">draft.txt</span>
          </div>
          <span className="text-[8px] uppercase font-bold tracking-widest text-zinc-300 bg-zinc-900 px-2.5 py-0.5 rounded border border-violet-500/20 font-mono">
            {t("ready")}
          </span>
        </div>

        <div className="relative border border-t-0 border-zinc-900 rounded-b-xl overflow-hidden bg-zinc-955/10 shadow-[inset_0_4px_16px_rgba(0,0,0,0.4)] min-h-[650px]">
          <MonacoSandbox
            language={codingProblem.language}
            value={code}
            onChange={onCodeChange}
            readOnly={callStatus !== CallStatus.ACTIVE}
          />
        </div>

        <AnimatePresence>
          {isCodingStuck && callStatus === CallStatus.ACTIVE && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-4 left-4 right-4 bg-zinc-950 border border-violet-500/20 text-zinc-300 rounded-xl p-3 flex gap-3 items-center justify-between shadow-2xl backdrop-blur-xl z-20"
            >
              <div className="flex gap-2.5 items-center">
                <div className="p-1.5 bg-zinc-900 rounded-lg border border-violet-500/20 animate-pulse">
                  <Lightbulb className="size-4 text-zinc-300" />
                </div>
                <span className="font-semibold text-zinc-300">{t("need_hint")}</span>
              </div>
              <Button
                onClick={onRequestHint}
                className="h-8 text-[9px] font-bold uppercase tracking-wider px-3.5 rounded-lg bg-violet-600 text-white hover:bg-violet-500 border border-violet-500/30 cursor-pointer shadow-lg active:scale-95"
              >
                {t("get_hint")}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {callStatus === CallStatus.ACTIVE && (
        <div className="flex justify-end gap-3 mt-2">
          <Button
            variant="outline"
            onClick={onRequestHint}
            className="text-[9px] font-bold uppercase tracking-widest px-4 py-2 h-9 border border-zinc-900 text-zinc-500 hover:bg-zinc-900 hover:text-white hover:border-violet-500/30 transition-all rounded-lg cursor-pointer"
          >
            <Sparkles className="size-3.5 text-zinc-300" /> {t("req_hint")}
          </Button>

          <Button
            onClick={onCheckSolution}
            className="text-[9px] font-bold uppercase tracking-widest px-4 py-2 h-9 bg-violet-600 text-white hover:bg-violet-500 border border-violet-500/30 transition-all rounded-lg cursor-pointer shadow-lg active:scale-95 flex items-center gap-1.5"
          >
            <CheckCircle2 className="size-3.5 text-white" /> Check Code & Proceed
          </Button>
        </div>
      )}
    </motion.div>
  );
}
