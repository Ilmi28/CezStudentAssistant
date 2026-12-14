import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, Clock, Pencil, Play, Trash2 } from "lucide-react";
import {
  Badge,
  ConfirmModal,
  EditQuizModal,
  LoadingScreen,
  PrimaryButton,
  SecondaryButton,
} from "../components";
import QuizStatsCard from "../components/domain/quiz/QuizStatsCard";
import QuizAttemptRow from "../components/domain/quiz/QuizAttemptRow";
import { useQuizDetails } from "../hooks/useQuizDetails";
import { countByDifficulty } from "../utils/difficulty";

interface QuizDetailsPageProps {
  setError: (msg: string) => void;
}

export default function QuizDetailsPage({ setError }: QuizDetailsPageProps) {
  const { t } = useTranslation();
  const { quiz, loading, starting, goBack, startAttempt, openAttempt, updateQuiz, deleteQuiz } =
    useQuizDetails(setError);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  if (loading || !quiz) {
    return <LoadingScreen message={t("quizDetails.loadingDetails")} />;
  }

  const pool = countByDifficulty(quiz.questions, (question) => question.difficulty);

  const numberedAttempts = [...quiz.attempts]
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
            aria-label={t("quizDetails.backBtn")}
            icon={<ChevronLeft size={22} strokeWidth={2.25} />}
            className="w-10 h-10 p-0 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0"
          />
          <div className="flex flex-col justify-center min-w-0 flex-1">
            {quiz.courseName && (
              <Badge variant="secondary" className="self-start mb-1">
                {quiz.courseName}
              </Badge>
            )}
            <h1 className="text-lg sm:text-xl font-bold text-foreground break-words leading-tight">
              {quiz.name}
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
            {t("quizDetails.editBtn")}
          </SecondaryButton>
          <SecondaryButton
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            icon={<Trash2 size={15} strokeWidth={2.25} className="text-rose-400" />}
            className="py-2.5 px-3.5 text-xs font-semibold flex-1 sm:flex-initial justify-center"
          >
            {t("common.delete", "Usuń")}
          </SecondaryButton>
          <PrimaryButton
            loading={starting}
            onClick={startAttempt}
            icon={<Play size={16} strokeWidth={2.25} />}
            className="py-2.5 px-4 text-xs font-semibold flex-1 sm:flex-initial justify-center"
          >
            {t("quizDetails.startNewAttempt")}
          </PrimaryButton>
        </div>
      </div>

      <QuizStatsCard quiz={quiz} />

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">
            {t("quizDetails.attemptsHistory")} ({quiz.attempts.length})
          </h3>
        </div>

        {quiz.attempts.length === 0 ? (
          <div className="bg-card rounded-xl border border-border p-10 text-center space-y-3">
            <Clock size={32} className="mx-auto text-muted-foreground/35 mb-2" />
            <p className="text-sm font-medium text-muted-foreground">{t("quizDetails.noAttempts")}</p>
            <p className="text-xs text-muted-foreground/60">{t("quizDetails.noAttemptsSubtitle")}</p>
            <div className="pt-2">
              <PrimaryButton
                loading={starting}
                onClick={startAttempt}
                icon={<Play size={15} strokeWidth={2.25} />}
                className="text-xs py-2 px-5"
              >
                {t("quizDetails.startNewAttempt")}
              </PrimaryButton>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {numberedAttempts.map(({ attempt, attemptNumber }) => (
              <QuizAttemptRow
                key={attempt.id}
                attempt={attempt}
                attemptNumber={attemptNumber}
                fallbackMaxPoints={quiz.maxPoints ?? 0}
                fallbackQuestionCount={quiz.questions.length}
                onOpen={() => openAttempt(attempt.id)}
              />
            ))}
          </div>
        )}
      </div>

      <EditQuizModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={updateQuiz}
        initialName={quiz.name}
        initialTimeLimitMinutes={quiz.timeLimitMinutes}
        initialQuestionCountPerAttempt={quiz.questionCountPerAttempt}
        initialEasyCount={quiz.easyQuestionCountPerAttempt}
        initialMediumCount={quiz.mediumQuestionCountPerAttempt}
        initialHardCount={quiz.hardQuestionCountPerAttempt}
        easyInPool={pool.easy}
        mediumInPool={pool.medium}
        hardInPool={pool.hard}
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={async () => {
          await deleteQuiz();
          setIsDeleteModalOpen(false);
        }}
        title="Usuń quiz"
        message="Czy na pewno chcesz usunąć ten quiz wraz ze wszystkimi pytaniami i historią podejść?"
        confirmBtnText="Usuń quiz"
        isDestructive
      />
    </div>
  );
}
