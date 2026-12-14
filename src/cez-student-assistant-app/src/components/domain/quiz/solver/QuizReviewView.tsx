import { useTranslation } from "react-i18next";
import type { QuestionDto } from "../../../../types";
import type { SelectedAnswers } from "../../../../utils/quizScoring";
import { PrimaryButton, SecondaryButton } from "../../../ui/Button";
import { QuestionTypeBadge } from "./QuestionBadges";

interface QuizReviewViewProps {
  questions: QuestionDto[];
  selectedAnswers: SelectedAnswers;
  onBackToQuestions: () => void;
  onSubmit: () => void;
}

export default function QuizReviewView({
  questions,
  selectedAnswers,
  onBackToQuestions,
  onSubmit,
}: QuizReviewViewProps) {
  const { t } = useTranslation();

  return (
    <div className="w-full bg-card rounded-xl border border-border shadow-sm overflow-hidden p-6 md:p-8 space-y-6">
      <h3 className="text-base font-bold text-foreground">{t("quizSolver.reviewTitle")}</h3>

      <div className="space-y-4">
        {questions.map((question, index) => {
          const selectedOptionIds = selectedAnswers[question.id] ?? [];

          return (
            <div key={question.id} className="p-4 rounded-xl bg-background/50 border border-border space-y-3">
              <div className="space-y-1.5">
                <div>
                  <QuestionTypeBadge type={question.type} />
                </div>
                <h4 className="text-[13px] font-semibold text-foreground leading-snug">
                  {index + 1}. {question.content}
                </h4>
              </div>

              <div className="space-y-1.5 pt-1">
                {question.options.map((option) => (
                  <div
                    key={option.id}
                    className={`p-3 rounded-lg text-xs md:text-[13px] border transition-colors duration-200 ease-out ${
                      selectedOptionIds.includes(option.id)
                        ? "bg-primary/10 border-primary/50 text-foreground font-semibold"
                        : "border-border/60 text-foreground/80 bg-card/40"
                    }`}
                  >
                    <span className="leading-relaxed block">{option.content}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-5 border-t border-border flex items-center justify-between gap-3">
        <SecondaryButton size="sm" onClick={onBackToQuestions}>
          {t("quizSolver.reviewBackToQuestions")}
        </SecondaryButton>

        <PrimaryButton size="sm" onClick={onSubmit} className="px-6 font-semibold">
          {t("quizSolver.submitAttemptBtn")}
        </PrimaryButton>
      </div>
    </div>
  );
}
