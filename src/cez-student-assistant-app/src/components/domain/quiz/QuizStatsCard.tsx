import { useTranslation } from "react-i18next";
import { Clock, HelpCircle, Layers, Target } from "lucide-react";
import type { QuizDetailsDto } from "../../../types";
import { QuizAttemptStatus } from "../../../enums/quizEnums";
import { countByDifficulty } from "../../../utils/difficulty";
import { countMasteredQuestions, formatPoints } from "../../../utils/quizScoring";
import Card from "../../ui/Card";
import MultiSegmentProgressBar from "../../ui/MultiSegmentProgressBar";
import StatTile from "../../ui/StatTile";
import Tooltip from "../../ui/Tooltip";

interface QuizStatsCardProps {
  quiz: QuizDetailsDto;
}

export default function QuizStatsCard({ quiz }: QuizStatsCardProps) {
  const { t } = useTranslation();

  const pool = countByDifficulty(quiz.questions, (question) => question.difficulty);
  const easyPerAttempt = quiz.easyQuestionCountPerAttempt ?? pool.easy;
  const mediumPerAttempt = quiz.mediumQuestionCountPerAttempt ?? pool.medium;
  const hardPerAttempt = quiz.hardQuestionCountPerAttempt ?? pool.hard;

  const hasDifficultyConfig =
    quiz.easyQuestionCountPerAttempt != null ||
    quiz.mediumQuestionCountPerAttempt != null ||
    quiz.hardQuestionCountPerAttempt != null;

  const configuredQuestionCount =
    quiz.questionCountPerAttempt ?? easyPerAttempt + mediumPerAttempt + hardPerAttempt;
  const configuredMaxPoints = hasDifficultyConfig
    ? easyPerAttempt + mediumPerAttempt * 2 + hardPerAttempt * 3
    : quiz.maxPoints ?? 0;

  const completedAttempts = quiz.attempts.filter(
    (attempt) => attempt.status === QuizAttemptStatus.Completed
  );
  const masteredCount = countMasteredQuestions(quiz.questions, completedAttempts);
  const poolSize = quiz.questions.length;
  const masteryPercentage = poolSize > 0 ? Math.round((masteredCount / poolSize) * 100) : 0;

  return (
    <Card className="p-3.5 sm:p-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5 xl:gap-4 sm:divide-x divide-border/50">
        <StatTile
          isFirst
          icon={<HelpCircle size={17} strokeWidth={2.25} />}
          label={t("quizDetails.stats.questions")}
          value={String(quiz.questionCountPerAttempt ?? configuredQuestionCount)}
        />
        <StatTile
          icon={<Layers size={17} strokeWidth={2.25} />}
          label={t("quizDetails.stats.questionPool")}
          value={String(poolSize)}
        />
        <StatTile
          noWrapValue
          icon={<Clock size={17} strokeWidth={2.25} />}
          label={t("quizDetails.stats.timeLimit")}
          value={quiz.timeLimitMinutes ? `${quiz.timeLimitMinutes} min` : t("quizDetails.stats.noLimit")}
        />
        <StatTile
          noWrapValue
          icon={<Target size={17} strokeWidth={2.25} />}
          label={t("quizDetails.stats.totalPoints")}
          value={`${formatPoints(configuredMaxPoints)} ${t("quizDetails.stats.pts")}`}
        />
      </div>

      {poolSize > 0 && (
        <div className="mt-4 pt-3.5 border-t border-border/50 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span>{t("quizDetails.stats.masteredQuestions")}</span>
              <Tooltip content={t("quizDetails.difficultyWeightTooltip")}>
                <div className="inline-flex items-center cursor-help text-muted-foreground/70 hover:text-foreground transition-colors">
                  <HelpCircle size={13} strokeWidth={2} />
                </div>
              </Tooltip>
            </div>
            <span className="text-foreground font-bold">
              {masteredCount} / {poolSize} {t("quizDetails.stats.questionsSuffix")} ({masteryPercentage}%)
            </span>
          </div>
          <MultiSegmentProgressBar
            segments={[
              {
                id: "progres",
                value: masteredCount,
                colorClass: "bg-emerald-500",
                customTooltip: `${t("quizDetails.stats.masteredQuestions")}: ${masteredCount} / ${poolSize} (${masteryPercentage}%)`,
              },
            ]}
            totalValue={poolSize}
            heightClass="h-3.5"
          />
        </div>
      )}

      {poolSize > 0 && (
        <div className="mt-4 pt-3.5 border-t border-border/50 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>{t("quizDetails.stats.difficultyBreakdown")}</span>
          </div>

          <MultiSegmentProgressBar
            segments={[
              {
                id: "easy",
                value: easyPerAttempt,
                colorClass: "bg-emerald-500",
                customTooltip: `${t("quizSolver.difficulty.easy", "Łatwe")} (${easyPerAttempt})`,
              },
              {
                id: "medium",
                value: mediumPerAttempt,
                colorClass: "bg-amber-500",
                customTooltip: `${t("quizSolver.difficulty.medium", "Średnie")} (${mediumPerAttempt})`,
              },
              {
                id: "hard",
                value: hardPerAttempt,
                colorClass: "bg-rose-500",
                customTooltip: `${t("quizSolver.difficulty.hard", "Trudne")} (${hardPerAttempt})`,
              },
            ]}
            heightClass="h-3.5"
          />
        </div>
      )}
    </Card>
  );
}
