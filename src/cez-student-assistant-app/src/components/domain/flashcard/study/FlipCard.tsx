import { useTranslation } from "react-i18next";
import { FlipHorizontal } from "lucide-react";
import type { FlashcardDto } from "../../../../types/flashcardTypes";
import { getDifficultyLabelKey, getDifficultyTextColorClass } from "../../../../utils/difficulty";

interface FlipCardProps {
  card: FlashcardDto;
  isFlipped: boolean;
  onFlip: () => void;
  position: string;
}

export default function FlipCard({ card, isFlipped, onFlip, position }: FlipCardProps) {
  const { t } = useTranslation();

  const difficultyLabel = t(getDifficultyLabelKey(card.difficulty));
  const difficultyColor = getDifficultyTextColorClass(card.difficulty);

  return (
    <div
      onClick={onFlip}
      className="relative z-20 w-full h-[320px] md:h-[380px] cursor-pointer perspective-1000 select-none group"
    >
      <div
        className={`relative w-full h-full duration-500 transform-style-3d transition-transform ${
          isFlipped ? "rotate-y-180" : ""
        }`}
      >
        <div className="absolute inset-0 w-full h-full rounded-2xl bg-card border-2 border-border p-6 md:p-8 flex flex-col justify-between items-center text-center backface-hidden shadow-sm group-hover:border-primary/50 transition-colors">
          <div className="flex items-center justify-between w-full">
            <span className={`text-[11px] font-extrabold uppercase tracking-wider ${difficultyColor}`}>
              {difficultyLabel}
            </span>
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <FlipHorizontal size={13} /> {t("flashcards.flipHint")}
            </span>
          </div>

          <div className="my-auto px-4">
            <h2 className="text-xl md:text-2xl font-extrabold text-foreground leading-snug">{card.front}</h2>
          </div>

          <div className="text-[11px] font-semibold text-muted-foreground">{position}</div>
        </div>

        <div className="absolute inset-0 w-full h-full rounded-2xl bg-card border-2 border-primary/40 p-6 md:p-8 flex flex-col justify-between items-center text-center backface-hidden rotate-y-180 shadow-sm">
          <div className="flex items-center justify-between w-full">
            <span className={`text-[11px] font-extrabold uppercase tracking-wider ${difficultyColor}`}>
              {difficultyLabel}
            </span>
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <FlipHorizontal size={13} /> {t("flashcards.flipBackHint")}
            </span>
          </div>

          <div className="my-auto px-4 overflow-y-auto max-h-[220px]">
            <p className="text-sm md:text-base font-semibold text-foreground/90 leading-relaxed">{card.back}</p>
          </div>

          <div className="text-[11px] font-semibold text-muted-foreground">{position}</div>
        </div>
      </div>
    </div>
  );
}
