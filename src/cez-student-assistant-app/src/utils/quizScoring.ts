import type { QuestionDto, QuizAttemptDto } from "../types";
import { QuestionType } from "../enums";
import { getDifficultyPoints } from "./difficulty";

export type SelectedAnswers = Record<string, string[]>;

const roundPoints = (points: number): number => parseFloat(points.toFixed(2));

export function formatPoints(points: number): string {
  return Number.isInteger(points) ? points.toString() : roundPoints(points).toString();
}

export function calculateQuestionPoints(question: QuestionDto, selectedIds: string[] = []): number {
  const maxPoints = getDifficultyPoints(question.difficulty);
  const correctOptionIds = question.options.filter((option) => option.isCorrect).map((option) => option.id);

  if (correctOptionIds.length === 0) {
    return 0;
  }

  if (question.type === QuestionType.SingleChoice) {
    const isCorrect = selectedIds.length === 1 && correctOptionIds.includes(selectedIds[0]);
    return isCorrect ? maxPoints : 0;
  }

  const correctSelected = selectedIds.filter((id) => correctOptionIds.includes(id)).length;
  const incorrectSelected = selectedIds.filter((id) => !correctOptionIds.includes(id)).length;
  const netCorrect = correctSelected - incorrectSelected;

  if (netCorrect <= 0) {
    return 0;
  }

  return roundPoints(maxPoints * (netCorrect / correctOptionIds.length));
}

export function calculateMaxPoints(questions: readonly QuestionDto[]): number {
  return questions.reduce((total, question) => total + getDifficultyPoints(question.difficulty), 0);
}

export function calculateTotalPoints(
  questions: readonly QuestionDto[],
  selectedAnswers: SelectedAnswers
): number {
  const total = questions.reduce(
    (sum, question) => sum + calculateQuestionPoints(question, selectedAnswers[question.id] ?? []),
    0
  );

  return roundPoints(total);
}

export function isAnsweredCorrectly(question: QuestionDto, selectedIds: string[]): boolean {
  const correctOptionIds = question.options.filter((option) => option.isCorrect).map((option) => option.id);

  if (correctOptionIds.length === 0) {
    return false;
  }

  if (question.type === QuestionType.SingleChoice) {
    return selectedIds.length === 1 && correctOptionIds.includes(selectedIds[0]);
  }

  return (
    selectedIds.length === correctOptionIds.length &&
    selectedIds.every((id) => correctOptionIds.includes(id))
  );
}

export function countMasteredQuestions(
  questions: readonly QuestionDto[],
  completedAttempts: readonly QuizAttemptDto[]
): number {
  if (questions.length === 0 || completedAttempts.length === 0) {
    return 0;
  }

  return questions.filter((question) =>
    completedAttempts.some((attempt) => {
      const answer = attempt.answers.find((candidate) => candidate.questionId === question.id);
      return answer ? isAnsweredCorrectly(question, answer.selectedOptionIds ?? []) : false;
    })
  ).length;
}
