import { Clock } from "lucide-react";
import type { QuestionDto } from "../../../../types";
import type { SelectedAnswers } from "../../../../utils/quizScoring";
import { formatTimeLeft } from "../../../../hooks/useQuizCountdown";

interface QuizSolverSidebarProps {
  questions: QuestionDto[];
  selectedAnswers: SelectedAnswers;
  currentQuestionIndex: number;
  isReviewMode: boolean;
  onSelectQuestion: (index: number) => void;
  timeLimitMinutes?: number | null;
  secondsLeft: number | null;
}

export default function QuizSolverSidebar({
  questions,
  selectedAnswers,
  currentQuestionIndex,
  isReviewMode,
  onSelectQuestion,
  timeLimitMinutes,
  secondsLeft,
}: QuizSolverSidebarProps) {
  const showTimer = timeLimitMinutes != null && timeLimitMinutes > 0;
  const isRunningOut = secondsLeft !== null && secondsLeft <= 60;

  return (
    <div className="w-full md:w-auto shrink-0 sticky top-[122px] sm:top-[126px] md:top-[148px] z-20 bg-background/95 backdrop-blur-md py-2.5 px-4 sm:px-6 -mx-4 sm:-mx-6 md:mx-0 md:px-0 md:py-0 md:bg-transparent md:backdrop-blur-none border-b md:border-b-0 border-border/50 self-start space-y-2.5 sm:space-y-3 order-1 md:order-2 transition-all">
      {showTimer && (
        <div
          className={`px-3 py-2 rounded-xl border flex items-center justify-center gap-2 shadow-xs bg-card transition-colors ${
            isRunningOut
              ? "border-rose-500/60 text-rose-500 font-bold bg-rose-500/10 animate-pulse"
              : "border-border text-foreground font-semibold"
          }`}
        >
          <Clock
            size={15}
            strokeWidth={2.25}
            className={isRunningOut ? "text-rose-500" : "text-primary"}
          />
          <span className="text-xs font-bold tabular-nums">
            {secondsLeft !== null ? formatTimeLeft(secondsLeft) : `${timeLimitMinutes} min`}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 md:grid md:grid-cols-5">
        {questions.map((question, index) => {
          const isCurrent = !isReviewMode && index === currentQuestionIndex;
          const isAnswered = (selectedAnswers[question.id]?.length ?? 0) > 0;

          const stateClass = isCurrent
            ? "border-2 border-primary text-primary font-bold shadow-xs"
            : isAnswered
              ? "border border-primary/60 text-foreground font-bold hover:border-primary/80"
              : "border-border text-muted-foreground/60 font-medium hover:border-border/80 hover:text-foreground";

          return (
            <button
              key={question.id}
              type="button"
              onClick={() => onSelectQuestion(index)}
              className={`w-9 h-9 md:w-10 md:h-10 rounded-xl bg-card ${stateClass} text-xs md:text-sm flex items-center justify-center transition-all duration-200 ease-out hover:scale-105 active:scale-95 cursor-pointer select-none shadow-2xs`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
