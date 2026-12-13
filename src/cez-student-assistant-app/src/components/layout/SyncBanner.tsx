import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react";
import { Card, Heading, Text, Flex, PrimaryButton } from "../index";
import { formatDateTime } from "../../helpers/dateHelper";
import type { SyncProgress } from "../../contexts/UIContext";

interface SyncBannerProps {
  syncing: boolean;
  onSyncCourses: () => void;
  isCezConnected?: boolean;
  lastCezSync?: string | null;
  syncProgress?: SyncProgress;
}

export default function SyncBanner({
  syncing,
  onSyncCourses,
  isCezConnected = false,
  lastCezSync,
  syncProgress,
}: SyncBannerProps) {
  const { t } = useTranslation();

  if (!isCezConnected) return null;

  const formattedDate = lastCezSync
    ? formatDateTime(lastCezSync, { dateStyle: "short", timeStyle: "short" })
    : null;

  const hasProgress = syncing && !!syncProgress && syncProgress.total > 0;

  const subtitle = syncing
    ? hasProgress
      ? t("courses.syncInProgressProgress", {
          completed: syncProgress!.completed,
          total: syncProgress!.total,
        })
      : t("courses.syncInProgress")
    : formattedDate
      ? t("courses.syncSubtitleDate", { date: formattedDate })
      : null;

  const progressPercent = hasProgress
    ? Math.round((syncProgress!.completed / syncProgress!.total) * 100)
    : 0;

  return (
    <Card className="p-5.5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
      <Flex align="center" gap={4} className="w-full md:w-auto">
        <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-primary shrink-0">
          <RefreshCw size={20} className={syncing ? "animate-spin" : ""} />
        </div>
        <div className="min-w-0 flex-1">
          <Heading level={3} size="sm" className="font-semibold">
            {t("courses.syncTitle")}
          </Heading>
          {subtitle && (
            <Text size="xs" variant="muted" className="mt-0.5">
              {subtitle}
            </Text>
          )}
          {hasProgress && (
            <div
              className="mt-2 h-1 w-full md:w-64 rounded-full bg-muted overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
            >
              <div
                className="h-full bg-primary transition-[width] duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}
        </div>
      </Flex>
      <Flex gap={2.5}>
        <PrimaryButton
          onClick={onSyncCourses}
          loading={syncing}
          icon={!syncing ? <RefreshCw size={14} /> : undefined}
        >
          {syncing ? t("courses.syncBtnLoading") : t("courses.syncBtn")}
        </PrimaryButton>
      </Flex>
    </Card>
  );
}
