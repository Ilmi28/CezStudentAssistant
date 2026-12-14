import type { FlashcardDto } from "../../../../types/flashcardTypes";
import { FlashcardStateEnum } from "../../../../enums/flashcardEnums";
import type { CardStates } from "../../../../hooks/useFlashcardStudy";

interface FlashcardNavigatorProps {
  cards: FlashcardDto[];
  ratedInSession: CardStates;
  currentIndex: number;
  onSelectCard: (index: number) => void;
}

const TILE_BASE =
  "w-9 h-9 md:w-10 md:h-10 rounded-xl bg-card text-xs md:text-sm flex items-center justify-center transition-all duration-200 ease-out hover:scale-105 active:scale-95 cursor-pointer select-none shadow-2xs";

function tileClassName(isCurrent: boolean, state?: FlashcardStateEnum): string {
  if (isCurrent) {
    return "border-2 border-primary text-primary font-bold shadow-xs";
  }

  if (state === FlashcardStateEnum.Mastered) {
    return "border border-emerald-500/70 text-emerald-400 font-bold hover:border-emerald-500";
  }

  if (state === FlashcardStateEnum.Learning) {
    return "border border-amber-500/70 text-amber-400 font-bold hover:border-amber-500";
  }

  return "border-border text-muted-foreground/60 font-medium hover:border-border/80 hover:text-foreground";
}

export default function FlashcardNavigator({
  cards,
  ratedInSession,
  currentIndex,
  onSelectCard,
}: FlashcardNavigatorProps) {
  return (
    <div className="w-full md:w-auto shrink-0 sticky top-[122px] sm:top-[126px] md:top-[148px] z-20 bg-background/95 backdrop-blur-md py-2.5 px-4 sm:px-6 -mx-4 sm:-mx-6 md:mx-0 md:px-0 md:py-0 md:bg-transparent md:backdrop-blur-none border-b md:border-b-0 border-border/50 self-start order-1 md:order-2 transition-all">
      <div className="flex flex-wrap items-center gap-2 md:grid md:grid-cols-5">
        {cards.map((card, index) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectCard(index)}
            className={`${TILE_BASE} ${tileClassName(index === currentIndex, ratedInSession[card.id])}`}
          >
            {index + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
