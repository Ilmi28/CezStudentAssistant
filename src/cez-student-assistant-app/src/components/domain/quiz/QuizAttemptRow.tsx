import { useTranslation } from "react-i18next";
import type { QuizAttemptDto } from "../../../types";
import { QuizAttemptStatus } from "../../../enums/quizEnums";
import { formatDuration } from "../../../helpers/durationHelper";
import { formatPolishQuestionCount } from "../../../helpers/pluralHelper";
import { formatPoints } from "../../../utils/quizScoring";
import { getScoreColorClass } from "../../../utils/scoreUtils";
import AttemptRow from "../../ui/AttemptRow";

interface QuizAttemptRowProps {
  attempt: QuizAttemptDto;
  attemptNumber: number;
  fallbackMaxPoints: number;
  fallbackQuestionCount: number;
  onOpen: () => void;
}

export default function QuizAttemptRow({
  attempt,
  attemptNumber,
  fallbackMaxPoints,
  fallbackQuestionCount,
  onOpen,
}: QuizAttemptRowProps) {
  const { t } = useTranslation();

  const earnedPoints = Number(attempt.points ?? 0);
  const maxPoints = attempt.maxPoints ?? fallbackMaxPoints;
  const percentage = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;
  const duration = formatDuration(attempt.startedAt, attempt.completedAt);

  const meta = [
    formatPolishQuestionCount(attempt.questionCount ?? fallbackQuestionCount),
    attempt.timeLimitMinutes
      ? `${attempt.timeLimitMinutes} min`
      : t("quizDetails.stats.noLimit", "Brak limitu"),
    ...(duration ? [duration] : []),
  ];

  const isCompleted = attempt.status === QuizAttemptStatus.Completed;
  const isInProgress = attempt.status === QuizAttemptStatus.InProgress;

  return (
    <AttemptRow
      attemptNumber={attemptNumber}
      startedAt={attempt.startedAt}
      meta={meta}
      onOpen={onOpen}
      score={
        <>
          {isCompleted && (
            <div className="flex flex-col items-end justify-center text-right">
              <span
                className={`text-base md:text-lg font-bold tabular-nums leading-tight ${getScoreColorClass(
                  percentage
                )}`}
              >
                {percentage}%
              </span>
              <span className="text-[11px] text-muted-foreground font-medium tabular-nums">
                {formatPoints(earnedPoints)} / {formatPoints(maxPoints)} pkt
              </span>
            </div>
          )}

          {isInProgress && (
            <div className="flex flex-col items-end justify-center text-right">
              <span className="text-xs font-bold text-amber-500 dark:text-amber-400 uppercase tracking-wider">
                {t("quizDetails.status.inProgress", "W TOKU")}
              </span>
            </div>
          )}
        </>
      }
    />
  );
}
