import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import pl from "./locales/pl.json";
import en from "./locales/en.json";

export function getBrowserLanguage(): "pl" | "en" {
  if (typeof navigator !== "undefined" && navigator.language) {
    return navigator.language.toLowerCase().startsWith("pl") ? "pl" : "en";
  }
  return "pl";
}

export function getInitialLanguage(): string {
  const saved = localStorage.getItem("language");
  if (saved === "pl" || saved === "en") {
    return saved;
  }
  return getBrowserLanguage();
}

i18n.use(initReactI18next).init({
  resources: {
    pl: { translation: pl },
    en: { translation: en }
  },
  lng: getInitialLanguage(),
  fallbackLng: "pl",
  interpolation: {
    escapeValue: false
  }
});

export default i18n;
