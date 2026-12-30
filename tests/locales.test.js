import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildSitemap, localizeHtml, readMessages } from '../scripts/localize';
import { site } from '../scripts/site';
import { LANGUAGES, localPath } from '../src/languages';

const base = new URL(site.url).pathname;
const source = readFileSync('index.html', 'utf8').replaceAll('%BASE_URL%', base);
const en = readMessages('en');
const ready = LANGUAGES.filter(({ code }) => readMessages(code));
const page = (code) => localizeHtml(source, code, readMessages(code) ?? en, base);
const alternates = (html) =>
  [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(([, tag, url]) => `${tag} ${url}`);
const texts = (html) =>
  Object.fromEntries([...html.matchAll(/<(\w+)[^>]*\sdata-i18n="(\w+)"[^>]*>([^<]*)<\/\1>/g)].map(([, , key, text]) => [key, text]));

describe('locale files', () => {
  test.each(ready)('$code has the English keys and placeholders', ({ code }) => {
    const messages = readMessages(code);
    expect(Object.keys(messages).sort()).toEqual(Object.keys(en).sort());
    const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(en)) {
      expect(messages[key].trim(), key).not.toBe('');
      expect(holes(messages[key]), key).toEqual(holes(en[key]));
    }
  });
});

describe('localized pages', () => {
  test.each(LANGUAGES)('$code has its own language, canonical and all alternates', ({ code, tag, og }) => {
    const html = page(code);
    const url = localPath(site.url, code);
    expect(html).toContain(`<html lang="${tag}" data-locale="${code}">`);
    expect(html.match(/<link rel="canonical"[^>]*>/g)).toEqual([`<link rel="canonical" href="${url}" />`]);
    expect(html).toContain(`<meta property="og:url" content="${url}" />`);
    expect(html).toContain(`<meta property="og:locale" content="${og}" />`);
    expect(alternates(html)).toHaveLength(13);
    expect(alternates(html)).toContain(`${tag} ${url}`);
    expect(alternates(html)).toContain(`x-default ${site.url}`);
    expect(alternates(html)).toEqual(alternates(page('en')));
  });

  test('every language is linked from the static page', () => {
    const html = page('ru');
    for (const { code, tag } of LANGUAGES) expect(html).toContain(`<a href="${localPath(base, code)}" hreflang="${tag}"`);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain(`<a href="${base}ru/" hreflang="ru" lang="ru" aria-current="page">`);
  });

  test('the Russian page has no English text left', () => {
    const ru = readMessages('ru');
    const russian = texts(page('ru'));
    const english = texts(page('en'));
    expect(Object.keys(russian).length).toBeGreaterThan(15);
    for (const [key, text] of Object.entries(russian)) expect(text, key).not.toBe(english[key]);
    const html = page('ru');
    for (const key of [site.titleKey, 'metaDescription', 'appName', 'tagline']) {
      expect(html).not.toContain(en[key]);
      expect(html).toContain(ru[key]);
    }
  });

  test('structured data comes from the dictionary', () => {
    const ru = readMessages('ru');
    const blocks = [...page('ru').matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, json]) => JSON.parse(json));
    const faq = blocks.find((item) => item['@type'] === 'FAQPage');
    expect(faq.mainEntity.map((item) => [item.name, item.acceptedAnswer.text])).toEqual(
      [1, 2, 3, 4, 5].map((n) => [ru[`faq${n}q`], ru[`faq${n}a`]]),
    );
    expect(blocks.find((item) => item['@type'] === 'WebApplication').description).toBe(ru.metaDescription);
  });

  test('public/sitemap.xml is current and lists every language', () => {
    const sitemap = readFileSync('public/sitemap.xml', 'utf8');
    expect(sitemap).toBe(buildSitemap());
    for (const slug of ['', ...site.guides]) {
      for (const { code } of LANGUAGES) expect(sitemap).toContain(`<loc>${localPath(site.url, code, slug)}</loc>`);
    }
    expect(sitemap.match(/<xhtml:link /g)).toHaveLength(LANGUAGES.length * (1 + site.guides.length) * 13);
  });

  test('guide links stay in the same language', () => {
    for (const slug of site.guides) {
      expect(page('ru')).toContain(`href="${base}ru/${slug}/"`);
      expect(page('en')).toContain(`href="${base}${slug}/"`);
    }
  });
});
