import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmModal, LoadingScreen } from "../components";
import StudyHeader from "../components/layout/StudyHeader";
import QuizResultsView from "../components/domain/quiz/solver/QuizResultsView";
import QuizReviewView from "../components/domain/quiz/solver/QuizReviewView";
import QuizQuestionView from "../components/domain/quiz/solver/QuizQuestionView";
import QuizSolverSidebar from "../components/domain/quiz/solver/QuizSolverSidebar";
import { useQuizAttempt } from "../hooks/useQuizAttempt";
import { useQuizCountdown } from "../hooks/useQuizCountdown";

interface QuizSolverPageProps {
  setError: (msg: string) => void;
}

export default function QuizSolverPage({ setError }: QuizSolverPageProps) {
  const { t } = useTranslation();
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  const {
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
  } = useQuizAttempt(setError);

  const secondsLeft = useQuizCountdown(attempt, isFinished, completeAttempt);

  if (loading || !attempt) {
    return <LoadingScreen message={t("quizSolver.loadingQuiz")} />;
  }

  if (isFinished) {
    return (
      <div className="w-full space-y-5 animate-in fade-in duration-300">
        <StudyHeader
          title={attempt.name}
          courseName={attempt.courseName}
          backLabel={t("quizDetails.backBtn")}
          onBack={leaveAttempt}
        />
        <QuizResultsView attempt={attempt} selectedAnswers={selectedAnswers} finalScore={finalScore} />
      </div>
    );
  }

  const questionCount = attempt.questions.length;
  const question = attempt.questions[currentQuestionIndex];

  const goToQuestion = (index: number) => {
    setCurrentQuestionIndex(index);
    setIsReviewMode(false);
  };

  return (
    <div className="w-full space-y-5 animate-in fade-in duration-300">
      <StudyHeader
        compact
        title={attempt.name}
        courseName={attempt.courseName}
        backLabel={t("quizDetails.backBtn")}
        onBack={leaveAttempt}
      />

      <div className="flex flex-col md:flex-row gap-4 items-start">
        <div className="flex-1 w-full order-2 md:order-1">
          {isReviewMode ? (
            <QuizReviewView
              questions={attempt.questions}
              selectedAnswers={selectedAnswers}
              onBackToQuestions={() => goToQuestion(questionCount - 1)}
              onSubmit={() => setShowSubmitModal(true)}
            />
          ) : (
            <QuizQuestionView
              question={question}
              questionIndex={currentQuestionIndex}
              questionCount={questionCount}
              selectedOptionIds={selectedAnswers[question.id] ?? []}
              onToggleOption={(optionId) => toggleOption(question.id, optionId, question.type)}
              onPrevious={() => setCurrentQuestionIndex((index) => Math.max(0, index - 1))}
              onNext={() => setCurrentQuestionIndex((index) => index + 1)}
              onGoToReview={() => setIsReviewMode(true)}
            />
          )}
        </div>

        <QuizSolverSidebar
          questions={attempt.questions}
          selectedAnswers={selectedAnswers}
          currentQuestionIndex={currentQuestionIndex}
          isReviewMode={isReviewMode}
          onSelectQuestion={goToQuestion}
          timeLimitMinutes={attempt.timeLimitMinutes}
          secondsLeft={secondsLeft}
        />
      </div>

      <ConfirmModal
        isOpen={showSubmitModal}
        onClose={() => setShowSubmitModal(false)}
        onConfirm={completeAttempt}
        title={t("quizSolver.submitModalTitle")}
        message={t("quizSolver.submitModalMessage")}
        confirmBtnText={t("quizSolver.submitModalConfirm")}
        isDestructive={false}
      />
    </div>
  );
}
