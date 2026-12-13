import { createContext, useState, useEffect, type ReactNode } from "react";
import { UserTheme } from "../types";
import {
  DARK_MODE_STORAGE_KEY,
  applyDarkModeClass,
  getInitialDarkMode,
  getInitialTheme,
  storeTheme,
} from "../helpers/themeHelper";

export interface SyncProgress {
  total: number;
  completed: number;
}

export const EMPTY_SYNC_PROGRESS: SyncProgress = { total: 0, completed: 0 };

export interface UIContextType {
  currentTheme: UserTheme;
  setCurrentTheme: React.Dispatch<React.SetStateAction<UserTheme>>;
  darkMode: boolean;
  setDarkMode: React.Dispatch<React.SetStateAction<boolean>>;
  loading: boolean;
  setLoading: (loading: boolean) => void;
  syncing: boolean;
  setSyncing: (syncing: boolean) => void;
  syncProgress: SyncProgress;
  setSyncProgress: (progress: SyncProgress) => void;
  showCezModal: boolean;
  setShowCezModal: (show: boolean) => void;
  errorMsg: string | null;
  setErrorMsg: (msg: string | null) => void;
  successMsg: string | null;
  setSuccessMsg: (msg: string | null) => void;
}

export const UIContext = createContext<UIContextType | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  // Both start from the cached values, so the user's theme is in place on the first render
  // instead of only after the preferences page has loaded the configuration from the API.
  const [currentTheme, setCurrentThemeState] = useState<UserTheme>(getInitialTheme);
  const [darkMode, setDarkMode] = useState<boolean>(getInitialDarkMode);

  const setCurrentTheme: React.Dispatch<React.SetStateAction<UserTheme>> = (value) => {
    setCurrentThemeState((previous) => {
      const next = typeof value === "function" ? (value as (prev: UserTheme) => UserTheme)(previous) : value;
      storeTheme(next);
      return next;
    });
  };

  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<SyncProgress>(EMPTY_SYNC_PROGRESS);
  const [showCezModal, setShowCezModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    applyDarkModeClass(darkMode);
    localStorage.setItem(DARK_MODE_STORAGE_KEY, darkMode ? "true" : "false");
  }, [darkMode]);

  return (
    <UIContext.Provider
      value={{
        currentTheme,
        setCurrentTheme,
        darkMode,
        setDarkMode,
        loading,
        setLoading,
        syncing,
        setSyncing,
        syncProgress,
        setSyncProgress,
        showCezModal,
        setShowCezModal,
        errorMsg,
        setErrorMsg,
        successMsg,
        setSuccessMsg,
      }}
    >
      {children}
    </UIContext.Provider>
  );
}
