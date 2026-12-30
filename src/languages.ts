export const LANGUAGES = [
  { code: 'en', tag: 'en', og: 'en_US', name: 'English' },
  { code: 'ru', tag: 'ru', og: 'ru_RU', name: 'Русский' },
  { code: 'es', tag: 'es', og: 'es_ES', name: 'Español' },
  { code: 'de', tag: 'de', og: 'de_DE', name: 'Deutsch' },
  { code: 'fr', tag: 'fr', og: 'fr_FR', name: 'Français' },
  { code: 'pt', tag: 'pt-BR', og: 'pt_BR', name: 'Português' },
  { code: 'it', tag: 'it', og: 'it_IT', name: 'Italiano' },
  { code: 'pl', tag: 'pl', og: 'pl_PL', name: 'Polski' },
  { code: 'tr', tag: 'tr', og: 'tr_TR', name: 'Türkçe' },
  { code: 'zh', tag: 'zh-Hans', og: 'zh_CN', name: '中文' },
  { code: 'ja', tag: 'ja', og: 'ja_JP', name: '日本語' },
  { code: 'ko', tag: 'ko', og: 'ko_KR', name: '한국어' },
] as const;

export type Locale = (typeof LANGUAGES)[number]['code'];

export function isLocale(value: unknown): value is Locale {
  return LANGUAGES.some((language) => language.code === value);
}

/** English lives at the base, every other language in its own folder. */
export function localPath(base: string, locale: Locale, slug = ''): string {
  return base + (locale === 'en' ? '' : `${locale}/`) + (slug ? `${slug}/` : '');
}

export function pageLocale(): Locale {
  const code = document.documentElement.dataset.locale;
  return isLocale(code) ? code : 'en';
}
