import { createEmptyChart } from './chart';
import { t } from './i18n';
import type { Locale } from './types';

/** Search engines see the page with a fresh chart, so its title must stay the same as in index.html. */
export function pageTitle(locale: Locale, eventName: string): string {
  const isDefault = eventName === createEmptyChart('en').eventName || eventName === createEmptyChart('ru').eventName;
  if (locale === 'ru') return isDefault ? 'Бесплатный план рассадки гостей на свадьбе' : `${t(locale, 'appName')} | ${eventName}`;
  return `Free Wedding Seating Chart Planner | ${isDefault ? 'No Sign-up' : eventName}`;
}
