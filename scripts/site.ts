import { localPath, type Locale } from '../src/languages.ts';

type Href = (base: string, locale: Locale) => string;

const guides = ['seating-chart-for-100-guests', 'how-many-guests-per-table', 'guest-list-template'];

export const site: {
  url: string;
  titleKey: string;
  lastmod: string;
  guides: string[];
  links: Record<string, Href>;
} = {
  url: 'https://zzdevi.ru/wedding-seating/',
  titleKey: 'metaTitle',
  lastmod: '2026-12-31',
  guides,
  /** data-i18n key of a link in index.html and where it goes in each language. */
  links: Object.fromEntries(
    guides.map((slug, index): [string, Href] => [`guide${index + 1}`, (base, locale) => localPath(base, locale, slug)]),
  ),
};
