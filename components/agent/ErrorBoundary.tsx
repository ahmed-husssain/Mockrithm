"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { logger } from "@/lib/logger";

interface ErrorBoundaryProps {
  section?: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected rendering error",
    };
  }

  componentDidCatch(error: Error) {
    logger.error(`[ErrorBoundary:${this.props.section || "Agent"}]`, error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-950/20 text-rose-300 text-xs flex items-center gap-3">
          <AlertTriangle className="size-4 shrink-0 text-rose-400" />
          <div className="flex-1">
            <div className="font-bold uppercase tracking-wider text-[10px]">
              {this.props.section || "Section"} encountered an error
            </div>
            <div className="text-[11px] text-rose-400/80 mt-0.5">
              {this.state.errorMessage}
            </div>
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: "" })}
            className="px-3 py-1 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-white text-[10px] font-bold uppercase cursor-pointer"
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
