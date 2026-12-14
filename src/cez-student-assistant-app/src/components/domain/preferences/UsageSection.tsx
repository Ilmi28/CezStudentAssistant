import { useTranslation } from "react-i18next";
import MultiSegmentProgressBar from "../../ui/MultiSegmentProgressBar";
import { Flex } from "../../ui/LayoutPrimitives";
import { Text } from "../../ui/Typography";
import PreferencesSection from "./PreferencesSection";
import type { UserUsageDto } from "../../../types";

interface UsageSectionProps {
  usage: UserUsageDto | null;
  loading: boolean;
}

export default function UsageSection({ usage, loading }: UsageSectionProps) {
  const { t } = useTranslation();

  const limit = usage?.dailyTokenLimit || 1;
  const used = usage?.dailyTokensUsed || 0;
  const reserved = usage?.dailyTokensReserved || 0;
  const remaining = Math.max(0, limit - (used + reserved));

  const percentOf = (value: number) => (limit > 0 ? ((value / limit) * 100).toFixed(1) : "0");
  const totalPercent = Math.min(100, Math.max(0, usage?.dailyUsagePercentage ?? 0));

  return (
    <PreferencesSection title={t("preferences.usageSection")}>
      <div className="space-y-2 py-1">
        {loading ? (
          <div className="h-6 animate-pulse bg-muted rounded-lg" />
        ) : usage ? (
          <div className="space-y-2">
            <Flex justify="between" align="baseline">
              <Text size="lg" variant="primary" className="font-bold">
                {totalPercent}%
              </Text>
            </Flex>

            <MultiSegmentProgressBar
              segments={[
                {
                  id: "real",
                  value: used,
                  colorClass: "bg-sky-500",
                  customTooltip: `Zużyte: ${used.toLocaleString()} (${percentOf(used)}%)`,
                },
                {
                  id: "reserved",
                  value: reserved,
                  colorClass: "bg-amber-500",
                  customTooltip: `Rezerwacje: ${reserved.toLocaleString()} (${percentOf(reserved)}%)`,
                },
              ]}
              totalValue={limit}
              heightClass="h-4"
              showRemainingSegment
              remainingSegmentTooltip={`Wolne: ${remaining.toLocaleString()} (${percentOf(remaining)}%)`}
            />
          </div>
        ) : null}
      </div>
    </PreferencesSection>
  );
}
