import { useTranslation } from "react-i18next";
import type { QuestionDto } from "../../../../types";
import { PrimaryButton, SecondaryButton } from "../../../ui/Button";
import { QuestionDifficultyBadge, QuestionTypeBadge } from "./QuestionBadges";

interface QuizQuestionViewProps {
  question: QuestionDto;
  questionIndex: number;
  questionCount: number;
  selectedOptionIds: string[];
  onToggleOption: (optionId: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  onGoToReview: () => void;
}

export default function QuizQuestionView({
  question,
  questionIndex,
  questionCount,
  selectedOptionIds,
  onToggleOption,
  onPrevious,
  onNext,
  onGoToReview,
}: QuizQuestionViewProps) {
  const { t } = useTranslation();
  const isLastQuestion = questionIndex >= questionCount - 1;

  return (
    <div className="w-full space-y-4">
      <div className="w-full h-2 bg-secondary rounded-full overflow-hidden border border-border/60">
        <div
          className="h-full bg-primary transition-all duration-300 ease-out"
          style={{ width: `${((questionIndex + 1) / questionCount) * 100}%` }}
        />
      </div>

      <div className="w-full bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="bg-muted/60 px-6 py-3 border-b border-border flex justify-between items-center">
          <div className="flex items-center gap-2">
            <QuestionTypeBadge type={question.type} />
          </div>
          <div>
            <QuestionDifficultyBadge difficulty={question.difficulty} />
          </div>
        </div>

        <div
          key={questionIndex}
          className="p-6 md:p-8 space-y-6 animate-in fade-in-50 slide-in-from-right-3 duration-300 ease-out"
        >
          <h3 className="text-base font-bold text-foreground leading-relaxed">{question.content}</h3>

          <div className="space-y-2.5">
            {question.options.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onToggleOption(option.id)}
                className={`w-full p-3.5 md:p-4 rounded-xl text-left text-xs md:text-[13px] border transition-colors duration-200 ease-out cursor-pointer ${
                  selectedOptionIds.includes(option.id)
                    ? "bg-primary/10 border-primary/60 text-foreground font-semibold shadow-xs"
                    : "border-border/70 bg-card/40 hover:bg-card hover:border-border text-foreground/80"
                }`}
              >
                <span className="leading-relaxed block">{option.content}</span>
              </button>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <SecondaryButton size="sm" onClick={onPrevious} disabled={questionIndex === 0}>
              {t("quizSolver.prevBtn")}
            </SecondaryButton>

            <PrimaryButton
              size="sm"
              onClick={isLastQuestion ? onGoToReview : onNext}
              className="px-5 font-semibold"
            >
              {isLastQuestion ? t("quizSolver.goToReviewBtn") : t("quizSolver.nextBtn")}
            </PrimaryButton>
          </div>
        </div>
      </div>
    </div>
  );
}
