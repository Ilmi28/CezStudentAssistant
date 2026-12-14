import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth, useUI, useCourse, useUser } from "../hooks";
import { useUserConfiguration } from "../hooks/useUserConfiguration";
import { useProfileForm } from "../hooks/useProfileForm";
import { formatDateTime } from "../helpers/dateHelper";
import {
  SecondaryButton,
  Select,
  Heading,
  Text,
  Grid,
  SetPasswordModal,
  ChangePasswordModal,
  ConfirmModal,
} from "../components";
import PreferencesSection from "../components/domain/preferences/PreferencesSection";
import ProfileSection from "../components/domain/preferences/ProfileSection";
import UsageSection from "../components/domain/preferences/UsageSection";
import CezSection from "../components/domain/preferences/CezSection";
import { authService } from "../services";
import { UserTheme, UserLanguage } from "../types";

export default function PreferencesPage() {
  const { t, i18n } = useTranslation();

  const {
    username,
    isCezConnected,
    lastCezSync,
    handleLogout,
    handleCezDisconnect,
    setIsCezConnected,
    setLastCezSync,
    checkAuthStatus,
  } = useAuth();

  const {
    applyTheme,
    updateTheme,
    updateUserLanguage,
    setShowCezModal,
    syncing,
    syncProgress,
    setSuccess,
  } = useUI();
  const { handleSyncCourses } = useCourse();
  const { usage, loadingUsage } = useUser();

  const {
    theme,
    setTheme,
    language,
    setLanguage,
    hasPassword,
    setHasPassword,
    profile,
    setProfile,
    loading: loadingConfig,
  } = useUserConfiguration({ applyTheme, setIsCezConnected, setLastCezSync });

  const profileForm = useProfileForm(profile, username, setProfile, checkAuthStatus, setSuccess);

  const [showSetPasswordModal, setShowSetPasswordModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showDisconnectCezModal, setShowDisconnectCezModal] = useState(false);
  const [cezError, setCezError] = useState<string | null>(null);

  const selectTheme = (newTheme: UserTheme) => {
    setTheme(newTheme);
    updateTheme(newTheme);
  };

  const selectLanguage = async (newLanguage: UserLanguage) => {
    setLanguage(newLanguage);
    const code = newLanguage === UserLanguage.English ? "en" : "pl";
    localStorage.setItem("language", code);
    await i18n.changeLanguage(code);
    await updateUserLanguage(newLanguage);
  };

  const requestDisconnect = () => {
    setCezError(null);

    if (hasPassword) {
      setShowDisconnectCezModal(true);
    } else {
      setCezError(t("preferences.disconnectPureCezWarning"));
    }
  };

  const confirmDisconnect = async () => {
    if (!hasPassword) {
      setCezError(t("preferences.disconnectPureCezWarning"));
      return;
    }

    setCezError(null);
    await handleCezDisconnect();
    setSuccess(t("preferences.cezDisconnectSuccess"));
  };

  const syncStatusText = syncing
    ? syncProgress.total > 0
      ? t("courses.syncInProgressProgress", {
          completed: syncProgress.completed,
          total: syncProgress.total,
        })
      : t("courses.syncInProgress")
    : t("courses.syncSubtitleDate", {
        date: lastCezSync
          ? formatDateTime(lastCezSync, { dateStyle: "medium", timeStyle: "short" })
          : t("courses.syncSubtitleNoDate"),
      });

  return (
    <div className="w-full space-y-8 pb-12 animate-in fade-in duration-300">
      <div>
        <Heading level={1} size="2xl" className="font-black tracking-tight">
          {t("preferences.title")}
        </Heading>
        <Text size="sm" variant="muted" className="mt-0.5 font-normal">
          {t("preferences.subtitle")}
        </Text>
      </div>

      <ProfileSection form={profileForm} />

      <PreferencesSection title={t("preferences.appSection")}>
        {loadingConfig ? (
          <div className="h-10 animate-pulse bg-muted rounded-xl" />
        ) : (
          <Grid cols={1} smCols={2} gap={4}>
            <div>
              <Text size="xs" variant="default" className="font-semibold mb-1.5 block">
                {t("preferences.themeLabel")}
              </Text>
              <Select
                value={theme}
                onChange={(value) => selectTheme(value as UserTheme)}
                options={[
                  { value: UserTheme.Dark, label: t("preferences.themeDark") },
                  { value: UserTheme.Light, label: t("preferences.themeLight") },
                  { value: UserTheme.System, label: t("preferences.themeSystem") },
                ]}
              />
            </div>

            <div>
              <Text size="xs" variant="default" className="font-semibold mb-1.5 block">
                {t("preferences.languageLabel")}
              </Text>
              <Select
                value={language}
                onChange={(value) => selectLanguage(value as UserLanguage)}
                options={[
                  { value: UserLanguage.Polish, label: t("preferences.langPolish") },
                  { value: UserLanguage.English, label: t("preferences.langEnglish") },
                ]}
              />
            </div>
          </Grid>
        )}
      </PreferencesSection>

      <UsageSection usage={usage} loading={loadingUsage} />

      <CezSection
        isConnected={isCezConnected}
        syncing={syncing}
        statusText={syncStatusText}
        error={cezError}
        onSyncOrConnect={() => (isCezConnected ? handleSyncCourses() : setShowCezModal(true))}
        onDisconnect={requestDisconnect}
      />

      <PreferencesSection title={t("preferences.securitySection")}>
        <div className="space-y-4">
          <div className="space-y-2">
            <Text size="xs" variant="default" className="font-semibold block">
              {t("preferences.passwordSection")}
            </Text>
            <div>
              <SecondaryButton
                onClick={() =>
                  hasPassword ? setShowChangePasswordModal(true) : setShowSetPasswordModal(true)
                }
              >
                {hasPassword ? t("preferences.changePasswordBtn") : t("preferences.setPasswordBtn")}
              </SecondaryButton>
            </div>
          </div>

          <div className="space-y-2">
            <Text size="xs" variant="default" className="font-semibold block">
              {t("preferences.logoutDesc")}
            </Text>
            <div>
              <SecondaryButton onClick={handleLogout}>{t("common.logout")}</SecondaryButton>
            </div>
          </div>
        </div>
      </PreferencesSection>

      <SetPasswordModal
        isOpen={showSetPasswordModal}
        onClose={() => setShowSetPasswordModal(false)}
        onSubmit={async (newPassword: string) => {
          await authService.setPassword(newPassword);
          setHasPassword(true);
          setCezError(null);
          setSuccess(t("preferences.passwordSetSuccess"));
        }}
      />

      <ChangePasswordModal
        isOpen={showChangePasswordModal}
        onClose={() => setShowChangePasswordModal(false)}
        onSubmit={async (currentPassword: string, newPassword: string) => {
          await authService.changePassword(currentPassword, newPassword);
          setSuccess(t("preferences.passwordChangeSuccess"));
        }}
      />

      <ConfirmModal
        isOpen={showDisconnectCezModal}
        onClose={() => setShowDisconnectCezModal(false)}
        onConfirm={confirmDisconnect}
        title={t("preferences.disconnectConfirmTitle")}
        message={t("preferences.disconnectConfirmMsg")}
        confirmBtnText={t("preferences.disconnectCez")}
        isDestructive={true}
      />
    </div>
  );
}
