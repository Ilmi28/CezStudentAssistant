import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronLeft, Clock, Pencil, Play, Trash2 } from "lucide-react";
import {
  Alert,
  Badge,
  ConfirmModal,
  EditFlashcardDeckModal,
  LoadingScreen,
  PrimaryButton,
  SecondaryButton,
} from "../components";
import AttemptRow from "../components/ui/AttemptRow";
import FlashcardDeckStatsCard from "../components/domain/flashcard/FlashcardDeckStatsCard";
import { useFlashcardDeckDetails } from "../hooks/useFlashcardDeckDetails";
import { QuizAttemptStatus } from "../enums/quizEnums";
import { formatDuration } from "../helpers/durationHelper";
import { countByDifficulty } from "../utils/difficulty";
import { getScoreColorClass } from "../utils/scoreUtils";

export default function FlashcardDeckDetailsPage() {
  const { t } = useTranslation();
  const { deck, loading, errorMessage, reload, goBack, deleteDeck, startStudy, openAttempt } =
    useFlashcardDeckDetails();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  if (loading) {
    return <LoadingScreen message={t("flashcards.loadingDeckDetails")} />;
  }

  if (errorMessage || !deck) {
    return (
      <div className="flex-1 p-6 md:p-8 w-full space-y-4">
        <SecondaryButton onClick={goBack} icon={<ArrowLeft size={14} />} size="sm">
          {t("flashcardDetails.backBtn")}
        </SecondaryButton>
        <Alert variant="error" message={errorMessage || t("flashcardDetails.notFound")} />
      </div>
    );
  }

  const pool = countByDifficulty(deck.cards, (card) => card.difficulty);

  const numberedAttempts = [...deck.attempts]
    .sort((left, right) => new Date(left.startedAt).getTime() - new Date(right.startedAt).getTime())
    .map((attempt, index) => ({ attempt, attemptNumber: index + 1 }))
    .reverse();

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300">
      <div className="sticky top-[57px] sm:top-[61px] md:top-[73px] z-30 bg-background/95 backdrop-blur-md -mx-4 px-4 sm:-mx-6 sm:px-6 py-2.5 sm:py-3 mb-2 sm:mb-4 border-b border-border/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <SecondaryButton
            type="button"
            onClick={goBack}
            aria-label={t("flashcardDetails.backBtn")}
            icon={<ChevronLeft size={22} strokeWidth={2.25} />}
            className="w-10 h-10 p-0 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0"
          />
          <div className="flex flex-col justify-center min-w-0 flex-1">
            {deck.courseName && (
              <Badge variant="secondary" className="self-start mb-1">
                {deck.courseName}
              </Badge>
            )}
            <h1 className="text-lg sm:text-xl font-bold text-foreground break-words leading-tight">
              {deck.name}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0 flex-wrap sm:flex-nowrap">
          <SecondaryButton
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            icon={<Pencil size={15} strokeWidth={2.25} />}
            className="py-2.5 px-3.5 text-xs font-semibold flex-1 sm:flex-initial justify-center"
          >
            {t("flashcardDetails.editBtn")}
          </SecondaryButton>
          <SecondaryButton
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            icon={<Trash2 size={15} strokeWidth={2.25} className="text-rose-400" />}
            className="py-2.5 px-3.5 text-xs font-semibold flex-1 sm:flex-initial justify-center"
          >
            {t("flashcardDetails.deleteBtn")}
          </SecondaryButton>
          <PrimaryButton
            type="button"
            disabled={deck.cardCount === 0}
            onClick={startStudy}
            icon={<Play size={16} strokeWidth={2.25} />}
            className="py-2.5 px-4 text-xs font-semibold w-full sm:w-auto justify-center"
          >
            {t("flashcardDetails.startStudyBtn")}
          </PrimaryButton>
        </div>
      </div>

      <FlashcardDeckStatsCard deck={deck} />

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">
            {t("flashcardDetails.attemptHistory", { count: deck.attempts.length })}
          </h3>
        </div>

        {deck.attempts.length === 0 ? (
          <div className="bg-card rounded-xl border border-border p-10 text-center space-y-3">
            <Clock size={32} className="mx-auto text-muted-foreground/35 mb-2" />
            <p className="text-sm font-medium text-muted-foreground">{t("flashcardDetails.noAttempts")}</p>
            <p className="text-xs text-muted-foreground/60">{t("flashcardDetails.noAttemptsSubtitle")}</p>
            <div className="pt-2">
              <PrimaryButton
                disabled={deck.cardCount === 0}
                onClick={startStudy}
                icon={<Play size={15} strokeWidth={2.25} />}
                className="text-xs py-2 px-5"
              >
                {t("flashcardDetails.startStudyBtn")}
              </PrimaryButton>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {numberedAttempts.map(({ attempt, attemptNumber }) => {
              const duration = formatDuration(attempt.startedAt, attempt.completedAt);
              const isCompleted = attempt.status === QuizAttemptStatus.Completed;

              return (
                <AttemptRow
                  key={attempt.id}
                  attemptNumber={attemptNumber}
                  startedAt={attempt.startedAt}
                  meta={[
                    t("flashcardDetails.cardsCount", { count: attempt.cardCount }),
                    ...(duration ? [duration] : []),
                  ]}
                  onOpen={() => openAttempt(attempt.id)}
                  score={
                    isCompleted ? (
                      <div className="flex flex-col items-end justify-center text-right">
                        <span
                          className={`text-base md:text-lg font-bold tabular-nums leading-tight ${getScoreColorClass(
                            attempt.progressPercentage
                          )}`}
                        >
                          {attempt.progressPercentage}%
                        </span>
                        <span className="text-[11px] text-muted-foreground font-medium tabular-nums">
                          {attempt.masteredCount} / {attempt.cardCount} {t("flashcardDetails.cardsUnit")}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-end justify-center text-right">
                        <span className="text-xs font-bold text-amber-500 dark:text-amber-400 uppercase tracking-wider">
                          {t("quizDetails.inProgress", "W TOKU")}
                        </span>
                      </div>
                    )
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      <EditFlashcardDeckModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        deckId={deck.id}
        initialName={deck.name}
        initialEasyCount={deck.easyCardCountPerAttempt}
        initialMediumCount={deck.mediumCardCountPerAttempt}
        initialHardCount={deck.hardCardCountPerAttempt}
        easyInPool={pool.easy}
        mediumInPool={pool.medium}
        hardInPool={pool.hard}
        onSuccess={reload}
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={async () => {
          await deleteDeck();
          setIsDeleteModalOpen(false);
        }}
        title="Usuń talię fiszek"
        message="Czy na pewno chcesz usunąć tę talię fiszek wraz ze wszystkimi fiszkami i postępem nauki?"
        confirmBtnText="Usuń talię"
        isDestructive
      />
    </div>
  );
}
