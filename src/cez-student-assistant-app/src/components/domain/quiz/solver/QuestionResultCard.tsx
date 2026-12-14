import type { QuestionDto } from "../../../../types";
import { getDifficultyPoints } from "../../../../utils/difficulty";
import { calculateQuestionPoints, formatPoints } from "../../../../utils/quizScoring";
import { QuestionDifficultyBadge, QuestionTypeBadge } from "./QuestionBadges";

interface QuestionResultCardProps {
  question: QuestionDto;
  index: number;
  selectedOptionIds: string[];
}

function optionClassName(isSelected: boolean, isCorrect: boolean): string {
  if (isSelected && isCorrect) {
    return "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-semibold";
  }

  if (isSelected && !isCorrect) {
    return "bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 font-semibold";
  }

  if (!isSelected && isCorrect) {
    return "border-emerald-500/35 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400 font-medium";
  }

  return "border-border/60 text-foreground/80 bg-background/40";
}

export default function QuestionResultCard({ question, index, selectedOptionIds }: QuestionResultCardProps) {
  const earnedPoints = calculateQuestionPoints(question, selectedOptionIds);
  const maxPoints = getDifficultyPoints(question.difficulty);
  const isFull = earnedPoints === maxPoints;
  const isPartial = earnedPoints > 0 && earnedPoints < maxPoints;

  const scoreColor = isFull ? "text-emerald-400" : isPartial ? "text-amber-400" : "text-rose-400";

  return (
    <div id={`report-question-${index}`} className="p-4 md:p-5 rounded-xl bg-card border border-border space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QuestionTypeBadge type={question.type} />
            <QuestionDifficultyBadge difficulty={question.difficulty} />
          </div>
          <span className={`text-xs font-bold tabular-nums ${scoreColor}`}>
            {formatPoints(earnedPoints)} / {formatPoints(maxPoints)} pkt
          </span>
        </div>

        <h4 className="text-[13px] font-semibold text-foreground leading-snug">
          {index + 1}. {question.content}
        </h4>
      </div>

      <div className="space-y-1.5 pt-1">
        {question.options.map((option) => (
          <div
            key={option.id}
            className={`p-3 rounded-lg text-xs md:text-[13px] border transition-colors ${optionClassName(
              selectedOptionIds.includes(option.id),
              option.isCorrect ?? false
            )}`}
          >
            <span className="leading-relaxed block">{option.content}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
