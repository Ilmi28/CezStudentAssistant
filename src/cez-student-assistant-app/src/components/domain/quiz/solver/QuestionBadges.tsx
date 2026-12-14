import { useTranslation } from "react-i18next";
import { QuestionDifficulty, QuestionType } from "../../../../enums/quizEnums";
import { toDifficulty } from "../../../../utils/difficulty";

const DIFFICULTY_BADGE_CLASSES: Record<QuestionDifficulty, string> = {
  [QuestionDifficulty.Easy]: "text-emerald-600 dark:text-emerald-400",
  [QuestionDifficulty.Medium]: "text-amber-600 dark:text-amber-400",
  [QuestionDifficulty.Hard]: "text-rose-600 dark:text-rose-400",
};

const DIFFICULTY_LABEL_KEYS: Record<QuestionDifficulty, string> = {
  [QuestionDifficulty.Easy]: "quizSolver.difficulty.easy",
  [QuestionDifficulty.Medium]: "quizSolver.difficulty.medium",
  [QuestionDifficulty.Hard]: "quizSolver.difficulty.hard",
};

export function QuestionTypeBadge({ type }: { type?: number }) {
  const { t } = useTranslation();

  return (
    <span className="text-xs text-muted-foreground font-medium">
      {type === QuestionType.MultipleChoice ? t("quizSolver.type.multiple") : t("quizSolver.type.single")}
    </span>
  );
}

export function QuestionDifficultyBadge({ difficulty }: { difficulty?: QuestionDifficulty }) {
  const { t } = useTranslation();
  const normalized = toDifficulty(difficulty);

  return (
    <span
      className={`text-[11px] font-bold uppercase tracking-wider ${DIFFICULTY_BADGE_CLASSES[normalized]}`}
    >
      {t(DIFFICULTY_LABEL_KEYS[normalized])}
    </span>
  );
}
