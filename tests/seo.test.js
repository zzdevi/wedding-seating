import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { addParsedGuests, createEmptyChart } from '../src/chart';
import { isLocale } from '../src/languages';
import { parseCsvGuests } from '../src/parse';
import { pageTitle } from '../src/title';

const html = readFileSync('index.html', 'utf8');
const guides = readdirSync('public', { withFileTypes: true }).filter((d) => d.isDirectory() && !isLocale(d.name)).map((d) => d.name);

describe('search pages', () => {
  test('a fresh chart keeps the title from index.html', () => {
    expect(html).toContain(`<title>${pageTitle('en', createEmptyChart('en').eventName)}</title>`);
    expect(pageTitle('en', 'Maya & Jordan')).toContain('Maya & Jordan');
  });

  test('the page has a heading before the app starts', () => {
    expect(html.match(/<h1>/g)).toHaveLength(1);
  });

  test('every guide is in the sitemap, linked and canonical', () => {
    const sitemap = readFileSync('public/sitemap.xml', 'utf8');
    expect(guides).toHaveLength(3);
    for (const slug of guides) {
      const page = readFileSync(`public/${slug}/index.html`, 'utf8');
      const url = `https://zzdevi.ru/wedding-seating/${slug}/`;
      expect(sitemap).toContain(`<loc>${url}</loc>`);
      const canonical = page.match(/<link[^>]*rel="canonical"[^>]*>/g) ?? [];
      expect(canonical).toHaveLength(1);
      expect(canonical[0]).toContain(`href="${url}"`);
      expect(page.match(/<h1>/g)).toHaveLength(1);
      expect(html).toContain(`%BASE_URL%${slug}/`);
      for (const [, href] of page.matchAll(/href="\.\.\/([a-z0-9-]+)\/"/g)) expect(existsSync(`public/${href}/index.html`)).toBe(true);
    }
  });

  test('the guest list template imports with every guest and rule', () => {
    const parsed = parseCsvGuests(readFileSync('public/guest-list-template/wedding-guest-list-template.csv', 'utf8'));
    const chart = addParsedGuests(createEmptyChart('en'), parsed.guests, parsed.rules);
    expect(chart.guests).toHaveLength(8);
    expect(chart.rules.map((r) => r.kind).sort()).toEqual(['apart', 'together', 'together', 'together']);
  });
});
