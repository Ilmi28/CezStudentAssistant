import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { flashcardService } from "../services/flashcardService";
import type { FlashcardDeckDetailsDto } from "../types/flashcardTypes";

export function useFlashcardDeckDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const [deck, setDeck] = useState<FlashcardDeckDetailsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const latestRef = useRef({ t });

  useEffect(() => {
    latestRef.current = { t };
  });

  const fromPath = (location.state as { fromPath?: string })?.fromPath;

  const loadDeck = useCallback(async () => {
    if (!id) {
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      setDeck(await flashcardService.getFlashcardDeckDetails(id));
    } catch (err) {
      console.warn("[useFlashcardDeckDetails] Failed to load deck:", err);
      setErrorMessage(
        err instanceof Error ? err.message : latestRef.current.t("flashcardDetails.fetchError")
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDeck();
  }, [loadDeck]);

  const exitPath = fromPath ?? (deck?.courseId ? `/course/${deck.courseId}` : "/courses");

  const goBack = useCallback(() => navigate(exitPath), [exitPath, navigate]);

  const deleteDeck = useCallback(async () => {
    if (!id) {
      return;
    }

    try {
      await flashcardService.deleteFlashcardDeck(id);
      navigate(exitPath);
    } catch (err) {
      console.warn("[useFlashcardDeckDetails] Failed to delete deck:", err);
      setErrorMessage(
        err instanceof Error ? err.message : latestRef.current.t("flashcardDetails.deleteError")
      );
    }
  }, [exitPath, id, navigate]);

  const startStudy = useCallback(async () => {
    if (!deck) {
      return;
    }

    const hasDifficultyConfig =
      deck.easyCardCountPerAttempt != null ||
      deck.mediumCardCountPerAttempt != null ||
      deck.hardCardCountPerAttempt != null;

    const difficultyFilter = hasDifficultyConfig
      ? {
          easyCount: deck.easyCardCountPerAttempt ?? undefined,
          mediumCount: deck.mediumCardCountPerAttempt ?? undefined,
          hardCount: deck.hardCardCountPerAttempt ?? undefined,
        }
      : { easyCount: undefined, mediumCount: undefined, hardCount: undefined };

    const totalSelected =
      deck.cardCountPerAttempt ||
      (hasDifficultyConfig
        ? (deck.easyCardCountPerAttempt ?? 0) +
          (deck.mediumCardCountPerAttempt ?? 0) +
          (deck.hardCardCountPerAttempt ?? 0)
        : deck.cards.length);

    const studyPath = `/flashcards/${deck.id}/study`;

    try {
      const attempt = await flashcardService.startFlashcardAttempt(deck.id, totalSelected);
      navigate(studyPath, {
        state: { fromPath: location.pathname, attemptId: attempt.id, ...difficultyFilter },
      });
    } catch (err) {
      console.warn("[useFlashcardDeckDetails] Failed to start attempt:", err);
      navigate(studyPath, { state: { fromPath: location.pathname, ...difficultyFilter } });
    }
  }, [deck, location.pathname, navigate]);

  const openAttempt = useCallback(
    (attemptId: string) => {
      if (!deck) {
        return;
      }

      navigate(`/flashcards/${deck.id}/study`, {
        state: { fromPath: location.pathname, attemptId },
      });
    },
    [deck, location.pathname, navigate]
  );

  return {
    deck,
    loading,
    errorMessage,
    reload: loadDeck,
    goBack,
    deleteDeck,
    startStudy,
    openAttempt,
  };
}
