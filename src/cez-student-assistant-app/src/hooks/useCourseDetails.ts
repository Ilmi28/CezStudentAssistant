import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { chatService } from "../services/chatService";
import { courseService } from "../services/courseService";
import { quizService } from "../services/quizService";
import { flashcardService } from "../services/flashcardService";
import { signalRService } from "../services/signalRService";
import type { CourseDetailsDto, CourseResourceDto } from "../types";
import type { QuizDto } from "../types/quizTypes";
import type { FlashcardDeckDto } from "../types/flashcardTypes";

export function useCourseDetails(onError: (message: string) => void) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const [course, setCourse] = useState<CourseDetailsDto | null>(null);
  const [files, setFiles] = useState<CourseResourceDto[]>([]);
  const [quizzes, setQuizzes] = useState<QuizDto[]>([]);
  const [decks, setDecks] = useState<FlashcardDeckDto[]>([]);
  const [loading, setLoading] = useState(true);

  const latestRef = useRef({ onError, navigate, t });

  useEffect(() => {
    latestRef.current = { onError, navigate, t };
  });

  const reportError = useCallback(() => {
    latestRef.current.onError(latestRef.current.t("common.genericError"));
  }, []);

  const refreshFiles = useCallback(async () => {
    if (id) {
      setFiles(await courseService.getCourseFiles(id));
    }
  }, [id]);

  const refreshQuizzes = useCallback(async () => {
    if (id) {
      setQuizzes((await quizService.getQuizzes(id)).items);
    }
  }, [id]);

  const refreshDecks = useCallback(async () => {
    if (id) {
      setDecks((await flashcardService.getFlashcardDecks(id)).items);
    }
  }, [id]);

  useEffect(() => {
    if (!id) {
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);

      try {
        const [details, filesData, quizzesData, decksData] = await Promise.all([
          courseService.getCourseDetails(id),
          courseService.getCourseFiles(id),
          quizService.getQuizzes(id),
          flashcardService.getFlashcardDecks(id),
        ]);

        if (cancelled) {
          return;
        }

        setCourse(details);
        setFiles(filesData);
        setQuizzes(quizzesData.items);
        setDecks(decksData.items);
      } catch (err) {
        if (cancelled) {
          return;
        }

        console.warn("[useCourseDetails] Failed to load details:", err);
        latestRef.current.onError(latestRef.current.t("common.genericError"));
        latestRef.current.navigate("/courses");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    signalRService.startConnection();
    const unsubscribe = signalRService.subscribeJobStatus((_jobId, status) => {
      if (status !== "Succeeded" && status !== "Failed") {
        return;
      }

      quizService
        .getQuizzes(id)
        .then((result) => setQuizzes(result.items))
        .catch(console.warn);
      flashcardService
        .getFlashcardDecks(id)
        .then((result) => setDecks(result.items))
        .catch(console.warn);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [id]);

  const updateCourse = useCallback(
    async (name: string, description?: string) => {
      if (!id) {
        return;
      }

      await courseService.updateCourse(id, name, description);
      setCourse(await courseService.getCourseDetails(id));
    },
    [id]
  );

  const deleteCourse = useCallback(async () => {
    if (!id) {
      return;
    }

    await courseService.deleteCourse(id);
    navigate("/courses");
  }, [id, navigate]);

  const uploadFile = useCallback(
    async (file: File) => {
      if (!id) {
        return;
      }

      await courseService.uploadCourseFile(id, file);
      await refreshFiles();
    },
    [id, refreshFiles]
  );

  const downloadFile = useCallback(
    async (fileId: string, fileName: string) => {
      if (!id) {
        return;
      }

      try {
        await courseService.downloadCourseFile(id, fileId, fileName);
      } catch (err) {
        console.warn("[useCourseDetails] File download failed:", err);
        reportError();
      }
    },
    [id, reportError]
  );

  const deleteFile = useCallback(
    async (fileId: string) => {
      if (!id) {
        return;
      }

      try {
        await courseService.deleteCourseFile(id, fileId);
        await refreshFiles();
      } catch (err) {
        console.warn("[useCourseDetails] File deletion failed:", err);
        reportError();
      }
    },
    [id, refreshFiles, reportError]
  );

  const toggleFileVisibility = useCallback(
    async (fileId: string) => {
      if (!id) {
        return;
      }

      try {
        await courseService.toggleCourseFileVisibility(id, fileId);
        await refreshFiles();
      } catch (err) {
        console.warn("[useCourseDetails] File visibility toggle failed:", err);
        reportError();
      }
    },
    [id, refreshFiles, reportError]
  );

  const generateQuiz = useCallback(
    async (
      questionCount: number,
      timeLimitMinutes?: number | null,
      additionalInstructions?: string,
      easyCount?: number | null,
      mediumCount?: number | null,
      hardCount?: number | null,
      questionCountPerAttempt?: number | null
    ) => {
      if (!id) {
        return;
      }

      await courseService.generateQuiz(
        id,
        questionCount,
        timeLimitMinutes,
        additionalInstructions,
        easyCount,
        mediumCount,
        hardCount,
        questionCountPerAttempt
      );
      await refreshQuizzes();
    },
    [id, refreshQuizzes]
  );

  const deleteQuiz = useCallback(
    async (quizId: string) => {
      if (!id) {
        return;
      }

      try {
        await quizService.deleteQuiz(quizId);
        await refreshQuizzes();
      } catch (err) {
        console.warn("[useCourseDetails] Quiz deletion failed:", err);
        reportError();
      }
    },
    [id, refreshQuizzes, reportError]
  );

  const generateFlashcards = useCallback(
    async (
      cardCount: number,
      additionalInstructions?: string,
      easyCount?: number | null,
      mediumCount?: number | null,
      hardCount?: number | null
    ) => {
      if (!id) {
        return;
      }

      await flashcardService.generateFlashcards(
        id,
        cardCount,
        additionalInstructions,
        easyCount,
        mediumCount,
        hardCount
      );
      await refreshDecks();
    },
    [id, refreshDecks]
  );

  const deleteDeck = useCallback(
    async (deckId: string) => {
      if (!id) {
        return;
      }

      try {
        await flashcardService.deleteFlashcardDeck(deckId);
        await refreshDecks();
      } catch (err) {
        console.warn("[useCourseDetails] Flashcard deck deletion failed:", err);
        reportError();
      }
    },
    [id, refreshDecks, reportError]
  );

  const createChatThread = useCallback(async () => {
    if (!id) {
      return;
    }

    try {
      setLoading(true);

      const courseFiles = await courseService.getCourseFiles(id);
      const created = await chatService.createChatThread({
        courseId: id,
        attachedResourceIds: courseFiles.filter((file) => !file.isHidden).map((file) => file.id),
      });

      navigate(`/chats/${created.id}`, { state: { fromPath: location.pathname } });
    } catch (err) {
      console.warn("[useCourseDetails] Failed to create chat thread:", err);
      reportError();
    } finally {
      setLoading(false);
    }
  }, [id, location.pathname, navigate, reportError]);

  return {
    courseId: id ?? "",
    course,
    files,
    quizzes,
    decks,
    loading,
    updateCourse,
    deleteCourse,
    uploadFile,
    downloadFile,
    deleteFile,
    toggleFileVisibility,
    generateQuiz,
    deleteQuiz,
    generateFlashcards,
    deleteDeck,
    createChatThread,
  };
}
