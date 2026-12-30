import { isDefaultEvent } from './chart';
import { t } from './i18n';
import type { Locale } from './types';

/** Search engines see the page with a fresh chart, so its title must stay the same as in the built page. */
export function pageTitle(locale: Locale, eventName: string): string {
  return isDefaultEvent(eventName) ? t(locale, 'metaTitle') : t(locale, 'titleNamed', { name: eventName });
}
