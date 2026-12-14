import { useTranslation } from "react-i18next";
import type { FlashcardDto } from "../../../../types/flashcardTypes";
import { FlashcardStateEnum } from "../../../../enums/flashcardEnums";
import type { CardStates } from "../../../../hooks/useFlashcardStudy";
import { getDifficultyLabelKey, getDifficultyPoints, getDifficultyTextColorClass } from "../../../../utils/difficulty";
import { getScoreColorClass } from "../../../../utils/scoreUtils";
import { PrimaryButton, SecondaryButton } from "../../../ui/Button";

interface FlashcardResultsViewProps {
  cards: FlashcardDto[];
  cardStates: CardStates;
  isReviewOnly: boolean;
  onBackToCards: () => void;
  onComplete: () => void;
}

function scrollToCard(index: number) {
  document.getElementById(`report-card-${index}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
}

export default function FlashcardResultsView({
  cards,
  cardStates,
  isReviewOnly,
  onBackToCards,
  onComplete,
}: FlashcardResultsViewProps) {
  const { t } = useTranslation();

  const stateOf = (card: FlashcardDto) => cardStates[card.id] || card.state;
  const masteredCount = Object.values(cardStates).filter((state) => state === FlashcardStateEnum.Mastered).length;

  const maxPoints = cards.reduce((sum, card) => sum + getDifficultyPoints(card.difficulty), 0);
  const earnedPoints = cards.reduce(
    (sum, card) =>
      stateOf(card) === FlashcardStateEnum.Mastered ? sum + getDifficultyPoints(card.difficulty) : sum,
    0
  );
  const scorePercent = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;

  return (
    <div className="flex flex-col md:flex-row gap-4 items-start">
      <div className="flex-1 w-full order-2 md:order-1 bg-card rounded-xl border border-border shadow-sm overflow-hidden p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold text-foreground">
              {masteredCount} / {cards.length} {t("flashcardDetails.cardsUnit")}
            </span>
            <span className={`text-base font-bold tabular-nums ${getScoreColorClass(scorePercent)}`}>
              {scorePercent}%
            </span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-3.5 w-full">
            {cards.map((card, index) => {
              const isMastered = stateOf(card) === FlashcardStateEnum.Mastered;

              return (
                <div
                  key={card.id}
                  id={`report-card-${index}`}
                  className="p-4 md:p-5 rounded-xl bg-card border border-border space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground bg-secondary px-2.5 py-0.5 rounded-md border border-border">
                        #{index + 1}
                      </span>
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-wider ${getDifficultyTextColorClass(
                          card.difficulty
                        )}`}
                      >
                        {t(getDifficultyLabelKey(card.difficulty))}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-bold ${isMastered ? "text-emerald-400" : "text-amber-400"}`}
                    >
                      {isMastered
                        ? t("flashcardDetails.stats.mastered")
                        : t("flashcardDetails.stats.learning")}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    <div className="p-3.5 rounded-xl bg-background border border-border/80 flex items-center">
                      <p className="text-xs md:text-sm font-bold text-foreground leading-snug">{card.front}</p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-secondary/40 border border-border/80 flex items-center">
                      <p className="text-xs md:text-sm font-medium text-foreground/90 leading-relaxed">
                        {card.back}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {!isReviewOnly && (
          <div className="pt-5 border-t border-border flex items-center justify-between gap-3">
            <SecondaryButton size="sm" onClick={onBackToCards}>
              {t("flashcards.reviewBackToCards")}
            </SecondaryButton>

            <PrimaryButton size="sm" onClick={onComplete} className="px-6 font-semibold">
              {t("flashcards.submitAttemptBtn")}
            </PrimaryButton>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 md:grid md:grid-cols-5 w-full md:w-auto shrink-0 md:sticky md:top-6 self-start order-1 md:order-2">
        {cards.map((card, index) => {
          const isMastered = stateOf(card) === FlashcardStateEnum.Mastered;

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => scrollToCard(index)}
              className={`w-9 h-9 md:w-10 md:h-10 rounded-xl bg-card border ${
                isMastered
                  ? "border-emerald-500/70 dark:border-emerald-500/60"
                  : "border-amber-500/70 dark:border-amber-500/60"
              } text-foreground font-bold text-xs md:text-sm flex items-center justify-center transition-all duration-200 ease-out hover:scale-105 active:scale-95 cursor-pointer select-none shadow-2xs`}
              title={`#${index + 1} - ${
                isMastered ? t("flashcardDetails.stats.mastered") : t("flashcardDetails.stats.learning")
              }`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
