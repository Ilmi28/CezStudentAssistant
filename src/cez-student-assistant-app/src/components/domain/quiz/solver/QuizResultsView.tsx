import { useTranslation } from "react-i18next";
import { Clock } from "lucide-react";
import type { QuizAttemptDetailsDto } from "../../../../types";
import { getDifficultyPoints } from "../../../../utils/difficulty";
import { calculateQuestionPoints, formatPoints, type SelectedAnswers } from "../../../../utils/quizScoring";
import { getScoreColorClass } from "../../../../utils/scoreUtils";
import QuestionResultCard from "./QuestionResultCard";

interface QuizResultsViewProps {
  attempt: QuizAttemptDetailsDto;
  selectedAnswers: SelectedAnswers;
  finalScore: number;
}

function formatTimeSpent(startedAt: string, completedAt?: string | null): string {
  const start = new Date(startedAt).getTime();
  const end = completedAt ? new Date(completedAt).getTime() : Date.now();
  const totalSeconds = Math.floor(Math.max(0, end - start) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return minutes === 0 ? `${seconds} s` : `${minutes} min ${seconds} s`;
}

function scrollToQuestion(index: number) {
  document.getElementById(`report-question-${index}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
}

export default function QuizResultsView({ attempt, selectedAnswers, finalScore }: QuizResultsViewProps) {
  const { t } = useTranslation();

  const maxPoints = attempt.questions.reduce(
    (sum, question) => sum + getDifficultyPoints(question.difficulty),
    0
  );
  const scorePercent = maxPoints > 0 ? Math.round((finalScore / maxPoints) * 100) : 0;

  return (
    <div className="flex flex-col md:flex-row gap-4 items-start">
      <div className="flex-1 w-full order-2 md:order-1 bg-card rounded-xl border border-border shadow-sm overflow-hidden p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold text-foreground">
              {formatPoints(finalScore)} / {formatPoints(maxPoints)} pkt
            </span>
            <span className={`text-base font-bold tabular-nums ${getScoreColorClass(scorePercent)}`}>
              {scorePercent}%
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
            {attempt.startedAt && (
              <div className="flex items-center gap-1.5 bg-background px-2.5 py-1 rounded-lg border border-border/60">
                <Clock size={13} className="text-primary shrink-0" />
                <span>
                  {t("quizSolver.timeSpent", "Czas")}:{" "}
                  <strong className="text-foreground font-semibold">
                    {formatTimeSpent(attempt.startedAt, attempt.completedAt)}
                  </strong>
                </span>
              </div>
            )}

            {attempt.timeLimitMinutes && (
              <div className="flex items-center gap-1.5 bg-background px-2.5 py-1 rounded-lg border border-border/60">
                <span>
                  {t("quizSolver.timeLimit", "Limit")}:{" "}
                  <strong className="text-foreground font-semibold">{attempt.timeLimitMinutes} min</strong>
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          {attempt.questions.map((question, index) => (
            <QuestionResultCard
              key={question.id}
              question={question}
              index={index}
              selectedOptionIds={selectedAnswers[question.id] ?? []}
            />
          ))}
        </div>
      </div>

      <div className="w-full md:w-auto shrink-0 sticky top-[122px] sm:top-[126px] md:top-[148px] z-20 bg-background/95 backdrop-blur-md py-2.5 px-4 sm:px-6 -mx-4 sm:-mx-6 md:mx-0 md:px-0 md:py-0 md:bg-transparent md:backdrop-blur-none border-b md:border-b-0 border-border/50 self-start space-y-2.5 sm:space-y-3 order-1 md:order-2 transition-all">
        <div className="flex flex-wrap items-center gap-2 md:grid md:grid-cols-5">
          {attempt.questions.map((question, index) => {
            const earned = calculateQuestionPoints(question, selectedAnswers[question.id] ?? []);
            const questionMax = getDifficultyPoints(question.difficulty);
            const isFull = earned === questionMax;
            const isPartial = earned > 0 && earned < questionMax;

            const borderClass = isFull
              ? "border-emerald-500/70 dark:border-emerald-500/60"
              : isPartial
                ? "border-amber-500/70 dark:border-amber-500/60"
                : "border-rose-500/70 dark:border-rose-500/60";

            const title = isFull
              ? t("quizSolver.finishedCorrectFeedback")
              : isPartial
                ? "Częściowo poprawna"
                : t("quizSolver.finishedIncorrectFeedback");

            return (
              <button
                key={question.id}
                type="button"
                onClick={() => scrollToQuestion(index)}
                className={`w-9 h-9 md:w-10 md:h-10 rounded-xl bg-card border ${borderClass} text-foreground font-bold text-xs md:text-sm flex items-center justify-center transition-all duration-200 ease-out hover:scale-105 active:scale-95 cursor-pointer select-none shadow-2xs`}
                title={`${index + 1}. ${title}`}
              >
                {index + 1}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
