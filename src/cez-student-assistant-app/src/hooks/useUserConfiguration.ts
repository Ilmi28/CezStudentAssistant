import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { userService } from "../services";
import { UserLanguage, UserTheme, type UserProfileDto } from "../types";

interface UseUserConfigurationOptions {
  applyTheme: (theme: UserTheme) => void;
  setIsCezConnected: (connected: boolean) => void;
  setLastCezSync: (date: string | null) => void;
}

export function useUserConfiguration({
  applyTheme,
  setIsCezConnected,
  setLastCezSync,
}: UseUserConfigurationOptions) {
  const { i18n } = useTranslation();

  const [theme, setTheme] = useState<UserTheme>(UserTheme.Dark);
  const [language, setLanguage] = useState<UserLanguage>(UserLanguage.Polish);
  const [hasPassword, setHasPassword] = useState(false);
  const [profile, setProfile] = useState<UserProfileDto | null>(null);
  const [loading, setLoading] = useState(true);

  const latestRef = useRef({ applyTheme, setIsCezConnected, setLastCezSync, i18n });

  useEffect(() => {
    latestRef.current = { applyTheme, setIsCezConnected, setLastCezSync, i18n };
  });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const [config, userProfile] = await Promise.all([
          userService.getUserConfiguration(),
          userService.getUserProfile().catch(() => null),
        ]);

        if (cancelled) {
          return;
        }

        const current = latestRef.current;

        setTheme(config.theme);
        current.applyTheme(config.theme);
        setLanguage(config.language);
        current.setIsCezConnected(config.isCezConnected);
        setHasPassword(!!config.hasPassword);

        if (userProfile) {
          setProfile(userProfile);
        }

        if (config.lastCezSync !== undefined) {
          current.setLastCezSync(config.lastCezSync);
        }

        const code = config.language === UserLanguage.English ? "en" : "pl";
        await current.i18n.changeLanguage(code);
        localStorage.setItem("language", code);
      } catch (err) {
        console.debug("[useUserConfiguration] Configuration load fallback:", err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  return {
    theme,
    setTheme,
    language,
    setLanguage,
    hasPassword,
    setHasPassword,
    profile,
    setProfile,
    loading,
  };
}
