import { defineConfig } from 'vite';
import { localizedPages, readMessages } from './scripts/localize.ts';
import { LANGUAGES } from './src/languages.ts';

export default defineConfig(() => {
  const base = process.env.VITE_BASE_PATH || '/';
  return {
    root: '.',
    base,
    publicDir: 'public',
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
    define: {
      __DEFAULT_EVENTS__: JSON.stringify(LANGUAGES.map(({ code }) => readMessages(code)?.defaultEvent).filter(Boolean)),
    },
    plugins: [
      localizedPages(base),
      {
        name: 'pages-not-found',
        generateBundle() {
          if (base === '/') return;
          this.emitFile({
            type: 'asset',
            fileName: '404.html',
            source: [
              '<!doctype html>',
              '<html lang="en">',
              '<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />',
              '<meta name="robots" content="noindex,follow" />',
              '<title>Page not found | Wedding Seating Chart</title>',
              '<link rel="icon" href="' + base + 'favicon.svg" type="image/svg+xml" /></head>',
              '<body><h1>Page not found / Страница не найдена</h1>',
              '<p><a href="' + base + '">Open the wedding seating chart / Открыть план рассадки</a></p></body>',
              '</html>',
            ].join(String.fromCharCode(10)),
          });
        },
      },
    ],
    server: {
      host: '127.0.0.1',
      port: 5173,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
    },
  };
});
