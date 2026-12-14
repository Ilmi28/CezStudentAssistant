import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { Alert, LoadingScreen } from "../components";
import StudyHeader from "../components/layout/StudyHeader";
import FlipCard from "../components/domain/flashcard/study/FlipCard";
import FlashcardRatingControls from "../components/domain/flashcard/study/FlashcardRatingControls";
import FlashcardNavigator from "../components/domain/flashcard/study/FlashcardNavigator";
import FlashcardResultsView from "../components/domain/flashcard/study/FlashcardResultsView";
import { useFlashcardStudy } from "../hooks/useFlashcardStudy";

export default function FlashcardStudyPage() {
  const { t } = useTranslation();

  const {
    deck,
    loading,
    errorMessage,
    sessionCards,
    cardStates,
    ratedInSession,
    currentIndex,
    currentCard,
    isLastCard,
    isFlipped,
    isFinished,
    isReviewOnly,
    toggleFlip,
    goToCard,
    goToPrevious,
    goToNext,
    finishSession,
    backToCards,
    rateCard,
    completeAttempt,
    leaveStudy,
  } = useFlashcardStudy();

  if (loading) {
    return <LoadingScreen message={t("flashcards.loadingStudy")} />;
  }

  if (errorMessage || !deck || sessionCards.length === 0) {
    return (
      <div className="flex-1 p-6 w-full space-y-4">
        <button
          onClick={leaveStudy}
          className="flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} /> {t("flashcardDetails.backBtn")}
        </button>
        <Alert variant="error" message={errorMessage || t("flashcards.noCardsInSession")} />
      </div>
    );
  }

  if (isFinished || isReviewOnly) {
    return (
      <div className="w-full space-y-5 animate-in fade-in duration-300">
        <StudyHeader
          title={deck.name}
          courseName={deck.courseName}
          backLabel={t("flashcardDetails.backBtn")}
          onBack={leaveStudy}
        />
        <FlashcardResultsView
          cards={sessionCards}
          cardStates={cardStates}
          isReviewOnly={isReviewOnly}
          onBackToCards={backToCards}
          onComplete={completeAttempt}
        />
      </div>
    );
  }

  if (!currentCard) {
    return null;
  }

  return (
    <div className="w-full space-y-5 animate-in fade-in duration-300">
      <StudyHeader
        compact
        title={deck.name}
        courseName={deck.courseName}
        backLabel={t("flashcards.exitStudy")}
        onBack={leaveStudy}
      />

      <div className="flex flex-col md:flex-row gap-4 items-start">
        <div className="flex-1 w-full space-y-4 order-2 md:order-1">
          <div className="w-full h-2 bg-secondary rounded-full overflow-hidden border border-border/60">
            <div
              className="h-full bg-primary transition-all duration-300 ease-out"
              style={{ width: `${((currentIndex + 1) / sessionCards.length) * 100}%` }}
            />
          </div>

          <FlipCard
            card={currentCard}
            isFlipped={isFlipped}
            onFlip={toggleFlip}
            position={`${currentIndex + 1} / ${deck.cards.length}`}
          />

          <FlashcardRatingControls
            ratedState={ratedInSession[currentCard.id]}
            isFirstCard={currentIndex === 0}
            isLastCard={isLastCard}
            onRate={rateCard}
            onPrevious={goToPrevious}
            onNext={goToNext}
            onFinish={finishSession}
          />
        </div>

        <FlashcardNavigator
          cards={sessionCards}
          ratedInSession={ratedInSession}
          currentIndex={currentIndex}
          onSelectCard={goToCard}
        />
      </div>
    </div>
  );
}
