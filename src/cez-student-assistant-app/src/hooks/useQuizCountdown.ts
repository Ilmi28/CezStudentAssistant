import { useEffect, useRef, useState } from "react";
import type { QuizAttemptDetailsDto } from "../types";

export function formatTimeLeft(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
}

export function hasTimeLimit(attempt: QuizAttemptDetailsDto | null): boolean {
  return attempt?.timeLimitMinutes != null && attempt.timeLimitMinutes > 0;
}

function getDeadlineMs(attempt: QuizAttemptDetailsDto): number | null {
  const limitMinutes = attempt.timeLimitMinutes;

  if (limitMinutes == null || limitMinutes <= 0) {
    return null;
  }

  if (attempt.expiresAt) {
    return new Date(attempt.expiresAt).getTime();
  }

  if (attempt.startedAt) {
    return new Date(attempt.startedAt).getTime() + limitMinutes * 60 * 1000;
  }

  return null;
}

export function useQuizCountdown(
  attempt: QuizAttemptDetailsDto | null,
  isStopped: boolean,
  onExpired: () => void
): number | null {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const onExpiredRef = useRef(onExpired);

  useEffect(() => {
    onExpiredRef.current = onExpired;
  }, [onExpired]);

  const isRunning = attempt !== null && !isStopped && hasTimeLimit(attempt);
  const deadlineMs = attempt !== null ? getDeadlineMs(attempt) : null;

  const secondsLeft = !isRunning
    ? null
    : deadlineMs === null
      ? (attempt.timeLimitMinutes as number) * 60
      : Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  useEffect(() => {
    if (secondsLeft === 0) {
      onExpiredRef.current();
    }
  }, [secondsLeft]);

  return secondsLeft;
}
