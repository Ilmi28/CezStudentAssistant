import { UserTheme } from "../types";

export const THEME_STORAGE_KEY = "theme";
export const DARK_MODE_STORAGE_KEY = "darkMode";

export function readStoredTheme(): UserTheme | null {
  const stored = Number(localStorage.getItem(THEME_STORAGE_KEY));

  return stored === UserTheme.Dark || stored === UserTheme.Light || stored === UserTheme.System
    ? (stored as UserTheme)
    : null;
}

export function storeTheme(theme: UserTheme): void {
  localStorage.setItem(THEME_STORAGE_KEY, String(theme));
}

export function prefersDarkColorScheme(): boolean {
  return !!window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function isDarkTheme(theme: UserTheme): boolean {
  if (theme === UserTheme.System) {
    return prefersDarkColorScheme();
  }
  return theme === UserTheme.Dark;
}

export function getInitialDarkMode(): boolean {
  const storedTheme = readStoredTheme();
  if (storedTheme !== null) {
    return isDarkTheme(storedTheme);
  }

  const storedDarkMode = localStorage.getItem(DARK_MODE_STORAGE_KEY);
  return storedDarkMode !== null ? storedDarkMode === "true" : true;
}

export function getInitialTheme(): UserTheme {
  return readStoredTheme() ?? UserTheme.Dark;
}

export function applyDarkModeClass(isDark: boolean): void {
  document.documentElement.classList.toggle("dark", isDark);
}
