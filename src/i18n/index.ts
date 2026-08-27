import { useSyncExternalStore } from "react";
import zhCN from "./locales/zh-CN.json";
import enUS from "./locales/en-US.json";

export type Language = "zh-CN" | "en-US";

const STORAGE_KEY = "openmausbot_language";

const resources: Record<Language, any> = {
  "zh-CN": zhCN,
  "en-US": enUS,
};

let currentLanguage: Language = (() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Language | null;
    if (saved === "zh-CN" || saved === "en-US") return saved;
    // Default to zh-CN for Chinese localization build, or check navigator
    return "zh-CN";
  } catch {
    return "zh-CN";
  }
})();

const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function getLanguage(): Language {
  return currentLanguage;
}

export function setLanguage(lang: Language): void {
  if (currentLanguage === lang) return;
  currentLanguage = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
  emitChange();
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

/**
 * Translate a dot-separated key, e.g. t('sidebar.newBot') or t('common.save')
 */
export function t(key: string, params?: Record<string, string | number>): string {
  const dict = resources[currentLanguage] || resources["zh-CN"];
  const keys = key.split(".");
  let val: any = dict;
  for (const k of keys) {
    if (val && typeof val === "object" && k in val) {
      val = val[k];
    } else {
      // Fallback to en-US if key missing in current dict
      const enDict = resources["en-US"];
      let fallbackVal: any = enDict;
      for (const ek of keys) {
        if (fallbackVal && typeof fallbackVal === "object" && ek in fallbackVal) {
          fallbackVal = fallbackVal[ek];
        } else {
          fallbackVal = undefined;
          break;
        }
      }
      val = fallbackVal ?? key;
      break;
    }
  }

  let result = typeof val === "string" ? val : key;
  if (params) {
    for (const [pk, pv] of Object.entries(params)) {
      result = result.replace(new RegExp(`\\{\\{${pk}\\}\\}|\\{${pk}\\}`, "g"), String(pv));
    }
  }
  return result;
}

export function useTranslation(): {
  t: (key: string, params?: Record<string, string | number>) => string;
  language: Language;
  setLanguage: (lang: Language) => void;
} {
  const lang = useSyncExternalStore<Language>(subscribe, getLanguage, () => "zh-CN");
  return {
    t: (key: string, params?: Record<string, string | number>) => t(key, params),
    language: lang,
    setLanguage,
  };
}

export default {
  t,
  getLanguage,
  setLanguage,
  useTranslation,
};
