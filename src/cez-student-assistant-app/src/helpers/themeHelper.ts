import { UserTheme } from "../types";

export const THEME_STORAGE_KEY = "theme";
export const DARK_MODE_STORAGE_KEY = "darkMode";

/** Reads the theme cached in localStorage, so the app starts with the user's own theme. */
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

/** Resolves a theme into the actual light/dark state used by the `dark` class. */
export function isDarkTheme(theme: UserTheme): boolean {
  if (theme === UserTheme.System) {
    return prefersDarkColorScheme();
  }
  return theme === UserTheme.Dark;
}

/**
 * Initial dark mode for the very first render: the cached theme when there is one,
 * otherwise the previously cached dark mode flag, otherwise dark.
 */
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

/** Applies the `dark` class to the document, used both on startup and on every theme change. */
export function applyDarkModeClass(isDark: boolean): void {
  document.documentElement.classList.toggle("dark", isDark);
}
