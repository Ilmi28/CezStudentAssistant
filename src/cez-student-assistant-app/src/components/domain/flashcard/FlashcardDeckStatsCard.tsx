import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BookOpen, CheckCircle2, HelpCircle, Layers } from "lucide-react";
import type { FlashcardDeckDetailsDto, FlashcardDto } from "../../../types/flashcardTypes";
import { FlashcardStateEnum } from "../../../enums/flashcardEnums";
import { countByDifficulty, getDifficultyPoints } from "../../../utils/difficulty";
import Card from "../../ui/Card";
import MultiSegmentProgressBar from "../../ui/MultiSegmentProgressBar";
import Tooltip from "../../ui/Tooltip";

interface FlashcardDeckStatsCardProps {
  deck: FlashcardDeckDetailsDto;
}

interface DeckStatProps {
  icon: ReactNode;
  iconClassName: string;
  label: string;
  value: ReactNode;
  className: string;
}

function DeckStat({ icon, iconClassName, label, value, className }: DeckStatProps) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div
        className={`w-9 h-9 rounded-lg bg-secondary/80 border border-border flex items-center justify-center shrink-0 ${iconClassName}`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <span className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-semibold block whitespace-nowrap truncate">
          {label}
        </span>
        <span className="text-lg font-bold text-foreground block truncate animate-in fade-in zoom-in-95 duration-300">
          {value}
        </span>
      </div>
    </div>
  );
}

export default function FlashcardDeckStatsCard({ deck }: FlashcardDeckStatsCardProps) {
  const { t } = useTranslation();

  const isMastered = (card: FlashcardDto) =>
    card.state === FlashcardStateEnum.Mastered ||
    deck.attempts.some(
      (attempt) =>
        attempt.cardStates && Number(attempt.cardStates[card.id]) === FlashcardStateEnum.Mastered
    );

  const masteredCount = deck.cards.filter(isMastered).length;
  const learningCount = deck.cards.filter(
    (card) => !isMastered(card) && card.state === FlashcardStateEnum.Learning
  ).length;

  const maxPoints = deck.cards.reduce((sum, card) => sum + getDifficultyPoints(card.difficulty), 0);
  const earnedPoints = deck.cards.reduce(
    (sum, card) => (isMastered(card) ? sum + getDifficultyPoints(card.difficulty) : sum),
    0
  );
  const masteredPercentage =
    maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : deck.progressPercentage;

  const pool = countByDifficulty(deck.cards, (card) => card.difficulty);

  return (
    <Card className="p-4 sm:p-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 xl:gap-4 divide-y sm:divide-y-0 sm:divide-x divide-border/50">
        <DeckStat
          className="pt-1 sm:pt-0"
          icon={<HelpCircle size={18} strokeWidth={2.25} />}
          iconClassName="text-foreground dark:text-white"
          label={t("flashcardDetails.stats.perAttempt")}
          value={deck.cardCountPerAttempt ?? deck.cardCount}
        />
        <DeckStat
          className="pt-1 sm:pt-0 sm:pl-3 xl:pl-4"
          icon={<Layers size={18} strokeWidth={2.25} />}
          iconClassName="text-foreground dark:text-white"
          label={t("flashcardDetails.stats.cardPool")}
          value={deck.cardCount}
        />
        <DeckStat
          className="pt-3 sm:pt-0 sm:pl-3 xl:pl-4"
          icon={<CheckCircle2 size={18} strokeWidth={2.25} />}
          iconClassName="text-emerald-600 dark:text-emerald-400"
          label={t("flashcardDetails.stats.mastered")}
          value={masteredCount}
        />
        <DeckStat
          className="pt-3 sm:pt-0 sm:pl-3 xl:pl-4"
          icon={<BookOpen size={18} strokeWidth={2.25} />}
          iconClassName="text-amber-600 dark:text-amber-400"
          label={t("flashcardDetails.stats.learning")}
          value={learningCount}
        />
      </div>

      {deck.cardCount > 0 && (
        <div className="mt-4 pt-3.5 border-t border-border/50 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span>{t("flashcardDetails.progress")}</span>
              <Tooltip content={t("flashcardDetails.difficultyWeightTooltip")}>
                <div className="inline-flex items-center cursor-help text-muted-foreground/70 hover:text-foreground transition-colors">
                  <HelpCircle size={13} strokeWidth={2} />
                </div>
              </Tooltip>
            </div>
            <span className="text-foreground font-bold">
              {t("flashcardDetails.progressText", {
                mastered: masteredCount,
                total: deck.cardCount,
                pct: masteredPercentage,
              })}
            </span>
          </div>
          <MultiSegmentProgressBar
            segments={[
              {
                id: "progres",
                value: masteredCount,
                colorClass: "bg-emerald-500",
                customTooltip: t("flashcardDetails.tooltipMastered", {
                  mastered: masteredCount,
                  total: deck.cardCount,
                  pct: masteredPercentage,
                }),
              },
            ]}
            totalValue={deck.cardCount}
            heightClass="h-3.5"
          />
        </div>
      )}

      {deck.cardCount > 0 && (
        <div className="mt-4 pt-3.5 border-t border-border/50 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>{t("flashcardDetails.difficulty")}</span>
          </div>

          <MultiSegmentProgressBar
            segments={[
              {
                id: "easy",
                value: pool.easy,
                colorClass: "bg-emerald-500",
                customTooltip: `${t("quizSolver.difficulty.easy")} (${pool.easy})`,
              },
              {
                id: "medium",
                value: pool.medium,
                colorClass: "bg-amber-500",
                customTooltip: `${t("quizSolver.difficulty.medium")} (${pool.medium})`,
              },
              {
                id: "hard",
                value: pool.hard,
                colorClass: "bg-rose-500",
                customTooltip: `${t("quizSolver.difficulty.hard")} (${pool.hard})`,
              },
            ]}
            heightClass="h-3.5"
          />
        </div>
      )}
    </Card>
  );
}
