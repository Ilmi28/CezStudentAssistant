import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { flashcardService } from "../services/flashcardService";
import { FlashcardStateEnum } from "../enums/flashcardEnums";
import { QuizAttemptStatus } from "../enums/quizEnums";
import type { FlashcardDeckDetailsDto, FlashcardDto } from "../types/flashcardTypes";
import { isEasyDifficulty, isHardDifficulty, isMediumDifficulty } from "../utils/difficulty";

const NO_LIMIT = 999;

export type CardStates = Record<string, FlashcardStateEnum>;

interface StudyLocationState {
  fromPath?: string;
  attemptId?: string;
  easyCount?: number;
  mediumCount?: number;
  hardCount?: number;
}

function selectSessionCards(deck: FlashcardDeckDetailsDto, filter: StudyLocationState | null): FlashcardDto[] {
  const hasFilterInState =
    filter?.easyCount !== undefined || filter?.mediumCount !== undefined || filter?.hardCount !== undefined;

  const hasFilterInDeck =
    deck.easyCardCountPerAttempt != null ||
    deck.mediumCardCountPerAttempt != null ||
    deck.hardCardCountPerAttempt != null;

  if (!hasFilterInState && !hasFilterInDeck) {
    const targetCount =
      deck.cardCountPerAttempt && deck.cardCountPerAttempt > 0 ? deck.cardCountPerAttempt : deck.cards.length;
    return deck.cards.slice(0, targetCount);
  }

  const easyLimit = filter?.easyCount ?? deck.easyCardCountPerAttempt ?? NO_LIMIT;
  const mediumLimit = filter?.mediumCount ?? deck.mediumCardCountPerAttempt ?? NO_LIMIT;
  const hardLimit = filter?.hardCount ?? deck.hardCardCountPerAttempt ?? NO_LIMIT;

  return [
    ...deck.cards.filter((card) => isEasyDifficulty(card.difficulty)).slice(0, easyLimit),
    ...deck.cards.filter((card) => isMediumDifficulty(card.difficulty)).slice(0, mediumLimit),
    ...deck.cards.filter((card) => isHardDifficulty(card.difficulty)).slice(0, hardLimit),
  ];
}

function statesFromDeck(deck: FlashcardDeckDetailsDto): CardStates {
  const states: CardStates = {};
  deck.cards.forEach((card) => {
    states[card.id] = card.state;
  });
  return states;
}

function statesFromAttempt(cardStates: Record<string, unknown>): CardStates {
  const states: CardStates = {};
  Object.entries(cardStates).forEach(([cardId, state]) => {
    states[cardId] = Number(state) as FlashcardStateEnum;
  });
  return states;
}

export function useFlashcardStudy() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const [deck, setDeck] = useState<FlashcardDeckDetailsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionCards, setSessionCards] = useState<FlashcardDto[]>([]);
  const [cardStates, setCardStates] = useState<CardStates>({});
  const [ratedInSession, setRatedInSession] = useState<CardStates>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isReviewOnly, setIsReviewOnly] = useState(false);

  const studyState = location.state as StudyLocationState | null;
  const attemptId = studyState?.attemptId;
  const fromPath = studyState?.fromPath || `/flashcards/${id}`;

  const hasCompletedAttempt = useRef(false);
  const latestRef = useRef({ studyState, attemptId });

  useEffect(() => {
    latestRef.current = { studyState, attemptId };
  });

  useEffect(() => {
    if (!id) {
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const data = await flashcardService.getFlashcardDeckDetails(id);

        if (cancelled) {
          return;
        }

        const cards = selectSessionCards(data, latestRef.current.studyState);
        const attempt = latestRef.current.attemptId
          ? data.attempts.find((candidate) => candidate.id === latestRef.current.attemptId)
          : undefined;
        const savedStates =
          attempt?.cardStates && Object.keys(attempt.cardStates).length > 0
            ? statesFromAttempt(attempt.cardStates)
            : null;

        setDeck(data);
        setSessionCards(cards);
        setCardStates(savedStates ?? statesFromDeck(data));
        setRatedInSession(savedStates ?? {});

        if (attempt?.status === QuizAttemptStatus.Completed) {
          setIsReviewOnly(true);
          setIsFinished(true);
        }

        if (savedStates) {
          const firstUnrated = cards.findIndex((card) => savedStates[card.id] === undefined);
          setCurrentIndex(firstUnrated !== -1 ? firstUnrated : Math.max(0, cards.length - 1));
        }
      } catch (err) {
        if (cancelled) {
          return;
        }

        console.warn("[useFlashcardStudy] Failed to load deck:", err);
        setErrorMessage(err instanceof Error ? err.message : "Błąd podczas wczytywania fiszek.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const currentCard: FlashcardDto | undefined = sessionCards[currentIndex];
  const isLastCard = currentIndex >= sessionCards.length - 1;

  const goToCard = useCallback((index: number) => {
    setCurrentIndex(index);
    setIsFlipped(false);
  }, []);

  const goToPrevious = useCallback(() => {
    if (currentIndex > 0) {
      goToCard(currentIndex - 1);
    }
  }, [currentIndex, goToCard]);

  const goToNext = useCallback(() => {
    if (isLastCard) {
      setIsFinished(true);
      return;
    }

    goToCard(currentIndex + 1);
  }, [currentIndex, goToCard, isLastCard]);

  const rateCard = useCallback(
    async (state: FlashcardStateEnum) => {
      if (!currentCard || isReviewOnly) {
        return;
      }

      setRatedInSession((previous) => ({ ...previous, [currentCard.id]: state }));
      setCardStates((previous) => ({ ...previous, [currentCard.id]: state }));

      try {
        if (attemptId) {
          await flashcardService.submitFlashcardAttemptCardState(attemptId, currentCard.id, state);
        } else {
          await flashcardService.updateFlashcardState(currentCard.id, state);
        }
      } catch (err) {
        console.warn("[useFlashcardStudy] Failed to update card state:", err);
      }

      goToNext();
    },
    [attemptId, currentCard, goToNext, isReviewOnly]
  );

  const completeAttempt = useCallback(async () => {
    if (attemptId && !hasCompletedAttempt.current) {
      hasCompletedAttempt.current = true;

      try {
        await flashcardService.completeFlashcardAttempt(attemptId);
      } catch (err) {
        console.warn("[useFlashcardStudy] Failed to complete attempt:", err);
      }
    }

    navigate(fromPath);
  }, [attemptId, fromPath, navigate]);

  const backToCards = useCallback(() => {
    setCurrentIndex(Math.max(0, sessionCards.length - 1));
    setIsFinished(false);
  }, [sessionCards.length]);

  const leaveStudy = useCallback(() => navigate(fromPath), [fromPath, navigate]);

  useEffect(() => {
    if (isFinished || isReviewOnly || !currentCard) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const shortcuts: Record<string, () => void> = {
        Space: () => setIsFlipped((flipped) => !flipped),
        ArrowLeft: goToPrevious,
        ArrowRight: goToNext,
        Digit1: () => rateCard(FlashcardStateEnum.Learning),
        Numpad1: () => rateCard(FlashcardStateEnum.Learning),
        Digit2: () => rateCard(FlashcardStateEnum.Mastered),
        Numpad2: () => rateCard(FlashcardStateEnum.Mastered),
      };

      const action = shortcuts[event.code];

      if (action) {
        event.preventDefault();
        action();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentCard, goToNext, goToPrevious, isFinished, isReviewOnly, rateCard]);

  return {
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
    toggleFlip: () => setIsFlipped((flipped) => !flipped),
    goToCard,
    goToPrevious,
    goToNext,
    finishSession: () => setIsFinished(true),
    backToCards,
    rateCard,
    completeAttempt,
    leaveStudy,
  };
}
