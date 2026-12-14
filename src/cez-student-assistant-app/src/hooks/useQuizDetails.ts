import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { quizService } from "../services/quizService";
import type { QuizDetailsDto } from "../types";

export function useQuizDetails(onError: (message: string) => void) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const [quiz, setQuiz] = useState<QuizDetailsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);

  const latestRef = useRef({ onError, navigate, t, locationState: location.state });

  useEffect(() => {
    latestRef.current = { onError, navigate, t, locationState: location.state };
  });

  const fromPath = (location.state as { fromPath?: string })?.fromPath;

  const fallbackPath = useCallback(
    (courseId?: string) => fromPath ?? (courseId ? `/course/${courseId}` : "/quizzes"),
    [fromPath]
  );

  useEffect(() => {
    if (!id) {
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);

      try {
        const data = await quizService.getQuizDetails(id);

        if (!cancelled) {
          setQuiz(data);
        }
      } catch (err) {
        if (cancelled) {
          return;
        }

        console.warn("[useQuizDetails] Failed to load quiz details:", err);
        const { onError: report, navigate: go, t: translate, locationState } = latestRef.current;
        report(translate("common.genericError"));
        go((locationState as { fromPath?: string })?.fromPath ?? "/quizzes");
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

  const reload = useCallback(async () => {
    if (id) {
      setQuiz(await quizService.getQuizDetails(id));
    }
  }, [id]);

  const goBack = useCallback(() => {
    navigate(fallbackPath(quiz?.courseId));
  }, [fallbackPath, navigate, quiz?.courseId]);

  const startAttempt = useCallback(async () => {
    if (!quiz) {
      return;
    }

    setStarting(true);

    try {
      const attempt = await quizService.startQuiz(quiz.id);
      navigate(`/quiz/attempt/${attempt.attemptId}`, {
        state: { initialAttempt: attempt, fromPath: fallbackPath(quiz.courseId) },
      });
    } catch (err) {
      console.warn("[useQuizDetails] Failed to start quiz:", err);
      onError(t("common.genericError"));
    } finally {
      setStarting(false);
    }
  }, [fallbackPath, navigate, onError, quiz, t]);

  const openAttempt = useCallback(
    (attemptId: string) => {
      navigate(`/quiz/attempt/${attemptId}`, { state: { fromPath: fallbackPath(quiz?.courseId) } });
    },
    [fallbackPath, navigate, quiz?.courseId]
  );

  const updateQuiz = useCallback(
    async (
      name: string,
      timeLimitMinutes?: number | null,
      questionCountPerAttempt?: number | null,
      easyCount?: number | null,
      mediumCount?: number | null,
      hardCount?: number | null
    ) => {
      if (!id) {
        return;
      }

      await quizService.updateQuiz(
        id,
        name,
        timeLimitMinutes,
        questionCountPerAttempt,
        easyCount,
        mediumCount,
        hardCount
      );
      await reload();
    },
    [id, reload]
  );

  const deleteQuiz = useCallback(async () => {
    if (!id) {
      return;
    }

    try {
      await quizService.deleteQuiz(id);
      navigate(fallbackPath(quiz?.courseId));
    } catch (err) {
      console.warn("[useQuizDetails] Failed to delete quiz:", err);
      onError(t("common.genericError"));
    }
  }, [fallbackPath, id, navigate, onError, quiz?.courseId, t]);

  return {
    quiz,
    loading,
    starting,
    goBack,
    startAttempt,
    openAttempt,
    updateQuiz,
    deleteQuiz,
  };
}
