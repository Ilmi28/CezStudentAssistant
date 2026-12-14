import { useTranslation } from "react-i18next";
import { Alert } from "../../ui/Alert";
import { SecondaryButton } from "../../ui/Button";
import { Flex } from "../../ui/LayoutPrimitives";
import { Text } from "../../ui/Typography";
import PreferencesSection from "./PreferencesSection";

interface CezSectionProps {
  isConnected: boolean;
  syncing: boolean;
  statusText: string;
  error: string | null;
  onSyncOrConnect: () => void;
  onDisconnect: () => void;
}

export default function CezSection({
  isConnected,
  syncing,
  statusText,
  error,
  onSyncOrConnect,
  onDisconnect,
}: CezSectionProps) {
  const { t } = useTranslation();

  return (
    <PreferencesSection
      title={t("preferences.cezSection")}
      action={
        <span
          className={`text-xs font-bold uppercase tracking-wider ${
            isConnected ? "text-emerald-400" : "text-amber-400"
          }`}
        >
          {isConnected ? t("preferences.connected") : t("preferences.notConnected")}
        </span>
      }
    >
      <Alert message={error} />

      <div className="space-y-3.5">
        <Text size="sm" variant="muted">
          {statusText}
        </Text>
        <Flex gap={3}>
          <SecondaryButton onClick={onSyncOrConnect} loading={syncing}>
            {isConnected ? t("preferences.syncNow") : t("courses.connectCezBtn")}
          </SecondaryButton>

          {isConnected && (
            <SecondaryButton onClick={onDisconnect}>{t("preferences.disconnectCez")}</SecondaryButton>
          )}
        </Flex>
      </div>
    </PreferencesSection>
  );
}
