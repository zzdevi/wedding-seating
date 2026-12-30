import type { Locale } from './languages';
import en from './locales/en.json';

export type MessageKey = keyof typeof en;
type Messages = Record<MessageKey, string>;

const files = import.meta.glob<Messages>(['./locales/*.json', '!./locales/en.json'], { import: 'default' });
const dictionaries: Partial<Record<Locale, Messages>> = { en };

/** Call before the first render. If the file cannot be loaded, the app stays usable in English. */
export async function loadLocale(locale: Locale): Promise<void> {
  if (dictionaries[locale]) return;
  try {
    const messages = await files[`./locales/${locale}.json`]?.();
    if (messages) dictionaries[locale] = messages;
  } catch (error) {
    console.warn('Could not load the language file', error);
  }
}

export function t(locale: Locale, key: MessageKey, vars: Record<string, string | number> = {}): string {
  let text = dictionaries[locale]?.[key] ?? en[key];
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, () => String(value));
  }
  return text;
}
