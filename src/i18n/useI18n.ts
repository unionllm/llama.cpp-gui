import { create } from 'zustand';
import { zhCN } from './zh-CN';
import { en } from './en';

export type Locale = 'zh-CN' | 'en';

const locales: Record<Locale, Record<string, string>> = {
  'zh-CN': zhCN,
  en: en,
};

export interface I18nStore {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
}

const getInitialLocale = (): Locale => {
  try {
    const stored = localStorage.getItem('locale');
    if (stored === 'zh-CN' || stored === 'en') return stored;
  } catch {
    // ignore
  }
  return 'zh-CN';
};

export const useI18n = create<I18nStore>((set, get) => ({
  locale: getInitialLocale(),
  setLocale: (locale: Locale) => {
    localStorage.setItem('locale', locale);
    set({ locale });
  },
  t: (key: string) => {
    const { locale } = get();
    return locales[locale]?.[key] ?? key;
  },
}));
