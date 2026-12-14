import { useTranslation } from "react-i18next";
import { FlashcardStateEnum } from "../../../../enums/flashcardEnums";
import { PrimaryButton, SecondaryButton } from "../../../ui/Button";

interface FlashcardRatingControlsProps {
  ratedState?: FlashcardStateEnum;
  isFirstCard: boolean;
  isLastCard: boolean;
  onRate: (state: FlashcardStateEnum) => void;
  onPrevious: () => void;
  onNext: () => void;
  onFinish: () => void;
}

const BUTTON_BASE =
  "w-full py-3.5 px-4 rounded-xl text-sm font-extrabold uppercase tracking-wider transition-all duration-200 cursor-pointer bg-card border";

const LEARNING_CLASSES = {
  selected: "border-amber-500 text-amber-400 opacity-100 shadow-xs",
  dimmed: "border-border text-amber-400/50 opacity-40 hover:opacity-70",
  idle: "border-border text-amber-400 hover:bg-muted/60 opacity-100",
};

const MASTERED_CLASSES = {
  selected: "border-emerald-500 text-emerald-400 opacity-100 shadow-xs",
  dimmed: "border-border text-emerald-400/50 opacity-40 hover:opacity-70",
  idle: "border-border text-emerald-400 hover:bg-muted/60 opacity-100",
};

function ratingClassName(
  classes: typeof LEARNING_CLASSES,
  isSelected: boolean,
  isOtherSelected: boolean
): string {
  if (isSelected) {
    return classes.selected;
  }

  return isOtherSelected ? classes.dimmed : classes.idle;
}

export default function FlashcardRatingControls({
  ratedState,
  isFirstCard,
  isLastCard,
  onRate,
  onPrevious,
  onNext,
  onFinish,
}: FlashcardRatingControlsProps) {
  const { t } = useTranslation();

  const isLearningSelected = ratedState === FlashcardStateEnum.Learning;
  const isMasteredSelected = ratedState === FlashcardStateEnum.Mastered;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3.5 w-full">
        <button
          type="button"
          onClick={() => onRate(FlashcardStateEnum.Learning)}
          className={`${BUTTON_BASE} ${ratingClassName(LEARNING_CLASSES, isLearningSelected, isMasteredSelected)}`}
        >
          {t("flashcards.learningBtn")}
        </button>

        <button
          type="button"
          onClick={() => onRate(FlashcardStateEnum.Mastered)}
          className={`${BUTTON_BASE} ${ratingClassName(MASTERED_CLASSES, isMasteredSelected, isLearningSelected)}`}
        >
          {t("flashcards.masteredBtn")}
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <SecondaryButton size="sm" onClick={onPrevious} disabled={isFirstCard}>
          {t("quizSolver.prevBtn")}
        </SecondaryButton>

        <PrimaryButton size="sm" onClick={isLastCard ? onFinish : onNext} className="px-5 font-semibold">
          {isLastCard ? t("quizSolver.goToReviewBtn") : t("quizSolver.nextBtn")}
        </PrimaryButton>
      </div>
    </div>
  );
}
