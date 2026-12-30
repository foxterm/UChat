# UChat AI website

Read this in other languages: [English](README.md) | [简体中文](README_CN.md)

Static source of <https://uchat.cn> — the standalone UChat AI product site, including
the landing page and the model / agent plazas, split out of the FoxTerm marketing site.
Everything is generated: EJS templates × per-language JSON packs → minified multilingual
HTML in `out/`.

UChat AI is a 100% native AI agent for macOS, iPhone and iPad. This repo hosts the
landing page, `/models` and `/agents`. Privacy Policy, Terms of Service, About and Contact stay on
<https://foxterm.app> (joint FoxTerm + UChat documents) and are linked externally —
there are no legal pages in this repo, and `npm run check` fails if a dead internal
link to one appears.

## Languages

10 locales, default `en`, served from language directories (`/`, `/zh-hans/`, `/ja/`, …):
English, 简体中文, 繁體中文, 日本語, Deutsch, Русский, Français, Español, 한국어, Português (Brasil).

## Build

```bash
npm install
npm run build     # templates × i18n → out/ (+ tailwind, sitemap.xml, robots.txt)
npm run check     # QA: copy coverage, SEO URLs, assets, minify, external-link rules
npm run serve     # preview out/ at http://localhost:8080
```

`npm run build` also compiles Tailwind v4 from `input.css` (it scans
`templates/**/*.ejs` for used classes) and copies `public/` into `out/`.

## Preview images

The landing page's Product preview section uses the App Store posters. The
English set lives in `public/assets/screenshots/<platform>/`; the Simplified
Chinese set lives in `public/assets/screenshots/zh/<platform>/`.
`templates/index.ejs` selects `/assets/screenshots/zh/` for Chinese pages
(`zh-hans`, `zh-hant`) and `/assets/screenshots/` for every other language.
`scripts/build.js` localizes the JSON-LD `screenshot` list the same way. Both
Chinese locales currently share the Simplified Chinese set.

Regenerate the 480/960 WebP files from the App Store masters (requires Pillow):

```bash
python3 scripts/build-preview-assets.py \
  --en /path/to/UChat/appstore/screenshots \
  --zh /path/to/UChat/appstore/screenshots-zh
```

## Layout

```mermaid
flowchart LR
  cfg[config/site.json] --> build[scripts/build.js]
  tpl[templates/*.ejs + partials] --> build
  i18n[i18n/&lt;lang&gt;.json] --> build
  build --> out[out/ HTML × 10 languages]
  css[input.css] --> tw[Tailwind CLI] --> out
  pub[public/ assets, favicon, llms.txt] --> out
  out --> edge[Tencent EdgeOne]
  geo[edge-functions/geo] --> banner[language banner]
  banner --> out
  plaza[scripts/plaza model data] --> build
  worker[MCP Worker /api/agents] -.fetch.-> out
```

| Path                   | Purpose                                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------- |
| `config/site.json`     | baseUrl, languages, page/nav/footer/product tables, SEO meta defaults                          |
| `templates/index.ejs`  | the landing page (hero, 2.0 release notes, features, tools, providers, pricing, FAQ, download) |
| `templates/models.ejs` | the model provider directory (`/models`)                                                       |
| `templates/agents.ejs` | the agent & tool directory (`/agents`), fetched from the Worker API at runtime                 |
| `templates/404.ejs`    | English-only 404 (not localized, so no hreflang alternates)                                    |
| `templates/partials/`  | `head`, `nav`, `footer`, `langSwitcher`                                                        |
| `i18n/<lang>.json`     | `_meta`, `_shared`, `index`, `models`, `agents`, `_seo` for one language                       |
| `scripts/plaza/`       | model catalog metadata, per-locale model copy, page UI merge tooling                           |
| `scripts/build.js`     | render → minify HTML → terser inline JS → Tailwind → sitemap/robots                            |
| `scripts/build-preview-assets.py` | regenerate landing-page preview WebP assets from the App Store posters            |
| `scripts/seo.js`       | SEO helpers: absolute social-image URLs, JSON-LD `@graph`, per-page sitemap `lastmod`          |
| `scripts/check.js`     | post-build invariants; run it after every content change                                       |
| `public/`              | favicon set, images, `style.css`, `script.js`, `llms.txt`                                      |
| `edge-functions/geo/`  | returns visitor country to the browser, CORS allow-list                                        |
| `edgeone.json`         | EdgeOne build command, output dir, `/zh*` → `/zh-hans                                          | zh-hant` 301s |

## Plazas

`/models` and `/agents` are localized catalog pages rendered with the same site
shell (head, nav, footer, Tailwind theme) as the landing page. The model market
is built statically from `scripts/plaza/data/models.json` and the per-locale
model copy. The agent plaza fetches its catalog from
`https://mcp.foxterm.app/api/agents?lang=<locale>` at runtime, so agent and tool
changes ship with the Worker without rebuilding this site. Page UI copy lives in
`scripts/plaza/data/ui/<lang>.json`, and `scripts/plaza/apply-i18n.js` merges UI,
nav/footer strings and `_seo` into `i18n/<lang>.json`. See
[docs/plazas.md](docs/plazas.md) for the API contract, data layout and extension
steps.

## Conventions

- Copy lives in arrays, flattened to dotted keys: `hero.title = ["…", "…"]` is read as
  `t["hero.title.0"]`, `t["hero.title.1"]`. Missing keys fall back to English at build time,
  so a new key can be added to `en.json` first and translated afterwards.
- Every locale must stay complete: add a key to all 10 packs (or accept the English fallback),
  then run `npm run check` — it reports any value that never renders.
- Internal links are localized automatically (`/zh-hans/…`); anything starting with `http(s):`,
  `//` or `#` is left untouched. Cross-product and legal links therefore go in `config/site.json`
  as absolute `https://foxterm.app/…` URLs.
- Downloads use the App Store listing only. `lang.storefront` drives the `#download` block
  in `templates/index.ejs` and each locale's JSON-LD `downloadUrl`; `script.js` also
  rewrites App Store links to the visitor's own storefront from `/geo`. The site does not
  offer the notarized macOS disk image; `npm run check` fails if a locale's App Store link
  is missing or if the removed DMG link reappears.
- Copyright years are never hardcoded: `script.js` rewrites `[data-copyright-year]` to
  `2026–<current year>`.
- hreflang alternates and `x-default` are generated from `config/langs` and stay inside
  `uchat.cn`. All UChat pages live on `uchat.cn`; FoxTerm no longer hosts a separate
  `/uchat` page.
- The language banner only suggests switching to another language on `uchat.cn`.

## SEO

- `config/site.json` `meta` owns the shared social image (`ogImage` / `twitterImage`,
  1200×630), its dimensions/type, `appIcon`, `appScreenshots` and `themeColor`. Per-language
  titles, descriptions and image alt text stay in `i18n/<lang>.json` `_seo`; social image URLs
  are made absolute at build time. `public/assets/og-image.png` is the share card and
  `public/assets/uchat-ai-96.webp` is the small nav/footer logo.
- `templates/partials/head.ejs` renders an explicit `<head>`, canonical, hreflang +
  `x-default`, one `og:locale:alternate` per other locale, and JSON-LD.
- `scripts/seo.js` builds one `@graph` per page: `WebSite`, `Organization`, the page's
  `SoftwareApplication` / `CollectionPage` (with absolute `image`, `screenshot`, `featureList`,
  `inLanguage`, `dateModified`), plus `FAQPage` on the landing page and `BreadcrumbList` on the
  plazas.
- `sitemap.xml` `lastmod` comes from the latest git commit touching that page's sources
  (templates, partials, locale pack, config, plaza data). Without git it falls back to the build
  date; set `site.lastmod` to a fixed date to override.
- `npm run check` validates head, canonical, hreflang, meta description length (≤160),
  absolute social images, JSON-LD entity types and `noindex` on 404.

## Deploy

Tencent EdgeOne runs `npm run build` and serves `./out`. `edge-functions/geo/index.ts`
exposes `/geo`; its CORS allow-list covers `foxterm.app`, `foxterm.cn` and `uchat.cn`.
Locally `/geo` is absent, so the banner simply stays hidden.
