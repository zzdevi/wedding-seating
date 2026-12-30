// Turns the built English index.html into one static page per language.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { escapeHtml } from '../src/html.ts';
import { LANGUAGES, isLocale, localPath, type Locale } from '../src/languages.ts';
import { languageSwitcher } from '../src/switcher.ts';
import { site } from './site.ts';

export type Messages = Record<string, string>;

const root = fileURLToPath(new URL('../', import.meta.url));

export function readMessages(locale: Locale): Messages | null {
  const file = `${root}src/locales/${locale}.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

function alternates(slug = ''): Array<{ tag: string; url: string }> {
  return [
    ...LANGUAGES.map(({ code, tag }) => ({ tag: tag as string, url: localPath(site.url, code, slug) })),
    { tag: 'x-default', url: localPath(site.url, 'en', slug) },
  ];
}

function replace(html: string, pattern: RegExp, next: (...groups: string[]) => string): string {
  if (!pattern.test(html)) throw new Error(`index.html has nothing that matches ${pattern}`);
  return html.replace(pattern, (_match, ...groups) => next(...groups));
}

function structuredData(block: string, locale: Locale, tag: string, messages: Messages): string {
  const data = JSON.parse(block);
  if (data['@type'] === 'FAQPage') {
    data.inLanguage = tag;
    data.mainEntity = [1, 2, 3, 4, 5].map((n) => ({
      '@type': 'Question',
      name: messages[`faq${n}q`],
      acceptedAnswer: { '@type': 'Answer', text: messages[`faq${n}a`] },
    }));
  } else {
    data.name = messages.appName;
    data.url = localPath(site.url, locale);
    data.inLanguage = tag;
    data.description = messages.metaDescription;
  }
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

export function localizeHtml(source: string, locale: Locale, messages: Messages, base: string): string {
  const { tag, og } = LANGUAGES.find((language) => language.code === locale)!;
  const url = localPath(site.url, locale);
  const title = messages[site.titleKey];
  const description = messages.metaDescription;
  const meta: Record<string, string> = {
    description,
    'og:url': url,
    'og:locale': og,
    'og:title': title,
    'og:description': description,
    'twitter:title': title,
    'twitter:description': description,
  };

  let html = replace(source, /<html[^>]*>/, () => `<html lang="${tag}" data-locale="${locale}">`);
  html = replace(html, /<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>`);
  for (const [name, content] of Object.entries(meta)) {
    html = replace(
      html,
      new RegExp(`(<meta\\s+(?:name|property)="${name}"\\s+content=")[^"]*(")`),
      (before, after) => before + escapeHtml(content) + after,
    );
  }
  html = replace(html, /( *)<link rel="canonical"[^>]*>/, (indent) =>
    [
      `<link rel="canonical" href="${url}" />`,
      ...alternates().map((item) => `<link rel="alternate" hreflang="${item.tag}" href="${item.url}" />`),
    ]
      .map((line) => indent + line)
      .join('\n'),
  );
  html = replace(
    html,
    /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g,
    (open, block, close) => open + structuredData(block, locale, tag, messages) + close,
  );
  html = replace(html, /<h1>[^<]*<\/h1>/, () => `<h1>${escapeHtml(messages.appName)}</h1>`);
  html = replace(html, /<p class="lede">[^<]*<\/p>/, () => `<p class="lede">${escapeHtml(messages.tagline)}</p>`);
  html = replace(html, /<!--language-switcher-->/, () => languageSwitcher(base, locale, messages.language));
  html = html.replace(/\s*<!--[\s\S]*?-->/g, '');
  html = replace(html, /(<(\w+)[^>]*\sdata-i18n="(\w+)"[^>]*>)[^<]*(<\/\2>)/g, (open, _name, key, close) => {
    if (!messages[key]) throw new Error(`${locale}: no text for ${key}`);
    return open + escapeHtml(messages[key]) + close;
  });
  for (const [key, href] of Object.entries(site.links)) {
    html = replace(
      html,
      new RegExp(`(<a href=")[^"]*("[^>]*data-i18n="${key}")`),
      (before, after) => before + escapeHtml(href(base, locale)) + after,
    );
  }
  return html;
}

export function buildSitemap(): string {
  const entries = ['', ...site.guides].flatMap((slug) => {
    const links = alternates(slug)
      .map((item) => `    <xhtml:link rel="alternate" hreflang="${item.tag}" href="${item.url}"/>`)
      .join('\n');
    return LANGUAGES.map(
      ({ code }) =>
        `  <url>\n    <loc>${localPath(site.url, code, slug)}</loc>\n    <lastmod>${site.lastmod}</lastmod>\n${links}\n  </url>`,
    );
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

export function localizedPages(base: string): Plugin {
  return {
    name: 'localized-pages',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      // Development only: the build writes real files in generateBundle.
      handler(html, context) {
        if (!context.server) return html;
        const path = (context.originalUrl ?? '/').split(/[?#]/)[0].slice(base.length);
        const code = path.split('/')[0];
        const locale = isLocale(code) ? code : 'en';
        return localizeHtml(html, locale, readMessages(locale) ?? readMessages('en')!, base);
      },
    },
    generateBundle(_options, bundle) {
      const missing = LANGUAGES.filter(({ code }) => !readMessages(code)).map(({ code }) => code);
      if (missing.length) {
        this.error(`Missing src/locales files: ${missing.join(', ')}. Run node scripts/sync-locales.mjs <folder>.`);
      }
      const page = bundle['index.html'];
      if (page?.type !== 'asset') this.error('index.html was not built');
      const source = String(page.source);
      const chunks = Object.values(bundle).filter((item) => item.type === 'chunk');
      for (const { code } of LANGUAGES) {
        let html = localizeHtml(source, code, readMessages(code)!, base);
        const chunk = chunks.find((item) => item.facadeModuleId?.endsWith(`/locales/${code}.json`));
        if (chunk) {
          html = html.replace('</head>', () => `  <link rel="modulepreload" crossorigin href="${base}${chunk.fileName}">\n  </head>`);
        }
        if (code === 'en') page.source = html;
        else this.emitFile({ type: 'asset', fileName: `${code}/index.html`, source: html });
      }
      const lost = LANGUAGES.flatMap(({ code }) => site.guides.map((slug) => localPath('public/', code, slug))).filter(
        (path) => !existsSync(`${root}${path}index.html`),
      );
      if (lost.length) this.warn(`The pages link to guides that do not exist yet: ${lost.join(', ')}`);
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(`${root}public/sitemap.xml`, buildSitemap());
}
