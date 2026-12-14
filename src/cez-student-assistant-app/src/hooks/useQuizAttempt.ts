import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { quizService } from "../services/quizService";
import { QuizAttemptStatus, QuestionType } from "../enums/quizEnums";
import type { QuizAttemptDetailsDto } from "../types";
import { calculateTotalPoints, type SelectedAnswers } from "../utils/quizScoring";

function toSelectedAnswers(attempt: QuizAttemptDetailsDto): SelectedAnswers {
  const answers: SelectedAnswers = {};

  attempt.answers?.forEach((answer) => {
    answers[answer.questionId] = answer.selectedOptionIds;
  });

  return answers;
}

function firstUnansweredIndex(attempt: QuizAttemptDetailsDto, answers: SelectedAnswers): number {
  const index = attempt.questions.findIndex((question) => (answers[question.id]?.length ?? 0) === 0);
  return index !== -1 ? index : Math.max(0, attempt.questions.length - 1);
}

export function useQuizAttempt(onError: (message: string) => void) {
  const { attemptId, id } = useParams<{ attemptId?: string; id?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const [attempt, setAttempt] = useState<QuizAttemptDetailsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedAnswers, setSelectedAnswers] = useState<SelectedAnswers>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [finalScore, setFinalScore] = useState(0);

  const latestRef = useRef({ onError, navigate, t, locationState: location.state });

  useEffect(() => {
    latestRef.current = { onError, navigate, t, locationState: location.state };
  });

  useEffect(() => {
    let cancelled = false;

    const fetchAttempt = async (): Promise<QuizAttemptDetailsDto | null> => {
      const { locationState } = latestRef.current;
      const fromNavigation = (locationState as { initialAttempt?: QuizAttemptDetailsDto })?.initialAttempt;

      if (fromNavigation && fromNavigation.attemptId === attemptId) {
        return fromNavigation;
      }

      if (attemptId) {
        return quizService.getQuizAttempt(attemptId);
      }

      if (id) {
        return quizService.startQuiz(id);
      }

      return null;
    };

    const load = async () => {
      setLoading(true);

      try {
        const details = await fetchAttempt();

        if (cancelled) {
          return;
        }

        if (!details) {
          latestRef.current.navigate("/quizzes");
          return;
        }

        const answers = toSelectedAnswers(details);

        setAttempt(details);
        setSelectedAnswers(answers);

        if (details.status === QuizAttemptStatus.Completed) {
          setFinalScore(calculateTotalPoints(details.questions, answers));
          setIsFinished(true);
        } else {
          setCurrentQuestionIndex(firstUnansweredIndex(details, answers));
          setIsReviewMode(false);
          setIsFinished(false);
        }
      } catch (err) {
        if (cancelled) {
          return;
        }

        console.warn("[useQuizAttempt] Failed to load quiz attempt:", err);
        latestRef.current.onError(latestRef.current.t("common.genericError"));
        latestRef.current.navigate("/quizzes");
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
  }, [attemptId, id]);

  const toggleOption = useCallback(
    async (questionId: string, optionId: string, questionType: number) => {
      if (isFinished || !attempt) {
        return;
      }

      const current = selectedAnswers[questionId] ?? [];
      const isMultiple = questionType === QuestionType.MultipleChoice;

      const updated = isMultiple
        ? current.includes(optionId)
          ? current.filter((selected) => selected !== optionId)
          : [...current, optionId]
        : current.includes(optionId)
          ? []
          : [optionId];

      setSelectedAnswers((previous) => ({ ...previous, [questionId]: updated }));

      try {
        await quizService.submitAnswer(attempt.attemptId, questionId, updated);
      } catch (err) {
        console.warn("[useQuizAttempt] Failed to save answer:", err);
      }
    },
    [attempt, isFinished, selectedAnswers]
  );

  const completeAttempt = useCallback(async () => {
    if (!attempt || isFinished) {
      return;
    }

    try {
      await quizService.completeQuizAttempt(attempt.attemptId);
      const completed = await quizService.getQuizAttempt(attempt.attemptId);

      setAttempt(completed);
      setFinalScore(calculateTotalPoints(completed.questions, selectedAnswers));
      setIsFinished(true);
    } catch (err) {
      console.warn("[useQuizAttempt] Failed to complete quiz attempt:", err);
      latestRef.current.onError(latestRef.current.t("common.genericError"));
    }
  }, [attempt, isFinished, selectedAnswers]);

  const leaveAttempt = useCallback(() => {
    const fromPath = (location.state as { fromPath?: string })?.fromPath;

    if (attempt?.quizId) {
      navigate(`/quiz/${attempt.quizId}`, { state: { fromPath } });
    } else if (fromPath) {
      navigate(fromPath);
    } else {
      navigate("/quizzes");
    }
  }, [attempt, location.state, navigate]);

  return {
    attempt,
    loading,
    selectedAnswers,
    currentQuestionIndex,
    setCurrentQuestionIndex,
    isReviewMode,
    setIsReviewMode,
    isFinished,
    finalScore,
    toggleOption,
    completeAttempt,
    leaveAttempt,
  };
}
