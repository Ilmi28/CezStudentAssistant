import { QuestionDifficulty } from "../enums";

export type DifficultyValue = QuestionDifficulty | string | number | null | undefined;

const DIFFICULTY_BY_NAME: Record<string, QuestionDifficulty> = {
  easy: QuestionDifficulty.Easy,
  medium: QuestionDifficulty.Medium,
  hard: QuestionDifficulty.Hard,
};

const DIFFICULTY_POINTS: Record<QuestionDifficulty, number> = {
  [QuestionDifficulty.Easy]: 1,
  [QuestionDifficulty.Medium]: 2,
  [QuestionDifficulty.Hard]: 3,
};

const DIFFICULTY_LABEL_KEYS: Record<QuestionDifficulty, string> = {
  [QuestionDifficulty.Easy]: "quizSolver.difficulty.easy",
  [QuestionDifficulty.Medium]: "quizSolver.difficulty.medium",
  [QuestionDifficulty.Hard]: "quizSolver.difficulty.hard",
};

const DIFFICULTY_TEXT_COLORS: Record<QuestionDifficulty, string> = {
  [QuestionDifficulty.Easy]: "text-emerald-400",
  [QuestionDifficulty.Medium]: "text-amber-400",
  [QuestionDifficulty.Hard]: "text-rose-400",
};

export function toDifficulty(value: DifficultyValue): QuestionDifficulty {
  if (typeof value === "number") {
    return value === QuestionDifficulty.Easy || value === QuestionDifficulty.Hard
      ? value
      : QuestionDifficulty.Medium;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    const asNumber = Number(trimmed);

    if (trimmed.length > 0 && !Number.isNaN(asNumber)) {
      return toDifficulty(asNumber);
    }

    return DIFFICULTY_BY_NAME[trimmed.toLowerCase()] ?? QuestionDifficulty.Medium;
  }

  return QuestionDifficulty.Medium;
}

export const isEasyDifficulty = (value: DifficultyValue): boolean =>
  toDifficulty(value) === QuestionDifficulty.Easy;

export const isMediumDifficulty = (value: DifficultyValue): boolean =>
  toDifficulty(value) === QuestionDifficulty.Medium;

export const isHardDifficulty = (value: DifficultyValue): boolean =>
  toDifficulty(value) === QuestionDifficulty.Hard;

export const getDifficultyPoints = (value: DifficultyValue): number =>
  DIFFICULTY_POINTS[toDifficulty(value)];

export const getDifficultyLabelKey = (value: DifficultyValue): string =>
  DIFFICULTY_LABEL_KEYS[toDifficulty(value)];

export const getDifficultyTextColorClass = (value: DifficultyValue): string =>
  DIFFICULTY_TEXT_COLORS[toDifficulty(value)];

export interface DifficultyCounts {
  easy: number;
  medium: number;
  hard: number;
}

export function countByDifficulty<T>(
  items: readonly T[],
  getDifficulty: (item: T) => DifficultyValue
): DifficultyCounts {
  return items.reduce<DifficultyCounts>(
    (counts, item) => {
      const difficulty = toDifficulty(getDifficulty(item));

      if (difficulty === QuestionDifficulty.Easy) counts.easy++;
      else if (difficulty === QuestionDifficulty.Hard) counts.hard++;
      else counts.medium++;

      return counts;
    },
    { easy: 0, medium: 0, hard: 0 }
  );
}
