import { escapeHtml } from './html.ts';
import { LANGUAGES, localPath, type Locale } from './languages.ts';

const GLOBE =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.6 4 5.7 4 9s-1 6.4-4 9c-3-2.6-4-5.7-4-9s1-6.4 4-9z"/></svg>';

/** The build writes the same markup into the static page, so the links work before the app starts. */
export function languageSwitcher(base: string, locale: Locale, label: string): string {
  const current = LANGUAGES.find((language) => language.code === locale) ?? LANGUAGES[0];
  const links = LANGUAGES.map(
    ({ code, tag, name }) =>
      `<li><a href="${escapeHtml(localPath(base, code))}" hreflang="${tag}" lang="${tag}"${code === locale ? ' aria-current="page"' : ''}>${name}</a></li>`,
  ).join('');
  return `<details class="lang"><summary aria-label="${escapeHtml(label)}: ${current.name}">${GLOBE}<span>${current.name}</span></summary><ul>${links}</ul></details>`;
}

/** Listens on the document because the app redraws its top bar. */
export function bindLanguageSwitcher(): void {
  const open = () => document.querySelector<HTMLDetailsElement>('details.lang[open]');
  const closeOutside = (target: EventTarget | null) => {
    const menu = open();
    if (menu && target instanceof Node && !menu.contains(target)) menu.open = false;
  };
  document.addEventListener('pointerdown', (event) => closeOutside(event.target), true);
  document.addEventListener('focusin', (event) => closeOutside(event.target));
  document.addEventListener('keydown', (event) => {
    const menu = open();
    if (event.key !== 'Escape' || !menu) return;
    menu.open = false;
    menu.querySelector('summary')?.focus();
  });
}
