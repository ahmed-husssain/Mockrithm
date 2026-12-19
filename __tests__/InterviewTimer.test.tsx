import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { InterviewTimer } from "@/components/interview/InterviewTimer";

describe("InterviewTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders Unlimited when initialSeconds is null", () => {
    render(<InterviewTimer initialSeconds={null} onTimeUp={vi.fn()} />);
    expect(screen.getByText("Unlimited")).toBeInTheDocument();
  });

  it("counts down every second and invokes onTimeUp at 00:00", () => {
    const onTimeUp = vi.fn();
    render(<InterviewTimer initialSeconds={3} onTimeUp={onTimeUp} />);

    expect(screen.getByText("00:03")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText("00:02")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText("00:00")).toBeInTheDocument();
    expect(onTimeUp).toHaveBeenCalledTimes(1);
  });
});
