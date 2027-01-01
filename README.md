# Wedding Seating Chart

[![As seen on Open Source Alternatives](https://www.opensourcealternatives.to/badge-osa.svg)](https://www.opensourcealternatives.to)

Free wedding seating chart planner that runs in the browser. No account, no backend, guest data stays in `localStorage`.

**[Open the planner](https://zzdevi.ru/wedding-seating/)**

![Wedding seating chart planner](https://zzdevi.ru/wedding-seating/og.jpg)

## Features

- Add guests by hand, paste a list, or import CSV
- Groups/families, meals, notes, and must-sit-together / must-not-sit-together rules
- Round and rectangular tables on a visual floor plan with drag-and-drop
- Auto-arrange that respects families, rules, and capacity, with violations listed
- Autosave, JSON import/export, CSV export, and a printable chart plus per-table lists
- 12 languages, each with its own page

## Run locally

```bash
npm install
npm run dev
```

```bash
npm test
npm run build
npm run preview
```

## Languages

12 languages: English at the base URL, the others at `/<code>/` (`ru es de fr pt it pl tr zh ja ko`). The page decides the language; saved data is shared between them. Texts are in `src/locales/<code>.json`, and every file needs the same keys as `en.json`.

```bash
node scripts/sync-locales.mjs <folder with the JSON files>  # copy new translations
node scripts/localize.ts                                    # rewrite public/sitemap.xml (Node 22.18+)
```

`npm run build` writes a translated static page for every language, with its own title, canonical, `hreflang` links and structured data. It stops if a language file is missing. Site address, links and sitemap date are in `scripts/site.ts`.

## GitHub Pages

The canonical site is https://zzdevi.ru/wedding-seating/. The GitHub Pages copy points to that canonical URL.
To publish updates, commit the source changes, then run:

```sh
npm run deploy:pages
```

This tests and builds the app under `/wedding-seating/` and pushes the result to the `gh-pages` branch. Set `GITHUB_TOKEN_EMBER` to authenticate, or use your existing Git credentials. The default `npm run build` builds for the site root.

## More for your wedding

- [Wedding table calculator](https://zzdevi.ru/wedding-table-calculator/): how many tables you need (free)
- [Vendor payment schedule](https://vadimverse48.gumroad.com/l/free-wedding-payment-schedule): spreadsheet (free)
- [Wedding planner spreadsheet](https://zzdevi.ru/wedding-planner-spreadsheet/en/): budget, RSVPs, meal counts and vendors (paid)

The seating planner is free and does not need any of them.

## Support links

The tip and download links are in `src/config.ts`. Leave a URL empty to hide its button.

## License

MIT
