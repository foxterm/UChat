# UChat AI 官网

其他语言：[English](README.md) | [简体中文](README_CN.md)

<https://uchat.cn> 的静态站点源码——从 FoxTerm 官网中独立出来的 UChat AI 产品站，
包含落地页与模型广场、智能体广场。全站由生成器产出：EJS 模板 × 各语言 JSON 文案包
→ 压缩后的多语言 HTML 输出到 `out/`。

UChat AI 是一款 100% 原生的 macOS / iPhone / iPad AI 智能体。本仓库承载落地页、
`/models` 与 `/agents`：
隐私政策、服务条款、关于我们、联系方式仍放在 <https://foxterm.app>（FoxTerm 与 UChat 的联合文档），
站内一律外链过去。仓库里没有协议页面，一旦出现指向本站不存在的协议页面死链，`npm run check` 会直接失败。

## 语言

10 种语言，默认 `en`，按语言目录发布（`/`、`/zh-hans/`、`/ja/` …）：
English、简体中文、繁體中文、日本語、Deutsch、Русский、Français、Español、한국어、Português (Brasil)。

## 构建

```bash
npm install
npm run build     # templates × i18n → out/（含 tailwind、sitemap.xml、robots.txt）
npm run check     # 质检：文案覆盖、SEO 链接、静态资源、压缩结果、外链约定
npm run serve     # 本地预览 out/，默认 http://localhost:8080
```

`npm run build` 会用 `input.css` 编译 Tailwind v4（扫描 `templates/**/*.ejs` 收集用到的类名），
并把 `public/` 素材复制进 `out/`。

## 预览图片

首页「产品预览」使用 App Store 上架图。英文图在 `public/assets/screenshots/<平台>/`，
简体中文图在 `public/assets/screenshots/zh/<平台>/`。`templates/index.ejs` 按页面语言选择：
`zh-hans` / `zh-hant` 使用 `/assets/screenshots/zh/`，其他语言使用
`/assets/screenshots/`；`scripts/build.js` 生成的 JSON-LD `screenshot` 列表也遵循同一规则。
当前两个中文语言共用简体中文一套图。

用 Pillow 从 App Store 母版重新生成 480/960 WebP：

```bash
python3 scripts/build-preview-assets.py \
  --en /path/to/UChat/appstore/screenshots \
  --zh /path/to/UChat/appstore/screenshots-zh
```

## 目录结构

```mermaid
flowchart LR
  cfg[config/site.json] --> build[scripts/build.js]
  tpl[templates/*.ejs + partials] --> build
  i18n[i18n/&lt;lang&gt;.json] --> build
  build --> out[out/ 10 语言 HTML]
  css[input.css] --> tw[Tailwind CLI] --> out
  pub[public/ 图标、图片、style.css、llms.txt] --> out
  out --> edge[腾讯云 EdgeOne]
  geo[edge-functions/geo] --> banner[语言提示条]
  banner --> out
  plaza[scripts/plaza 模型数据] --> build
  worker[MCP Worker /api/agents] -.fetch.-> out
```

| 路径                   | 作用                                                                |
| ---------------------- | ------------------------------------------------------------------- |
| `config/site.json`     | baseUrl、语言表、页面/导航/页脚/产品表、SEO 默认 meta               |
| `templates/index.ejs`  | 落地页正文（首屏、2.0 新特性、特性、工具、供应商、定价、FAQ、下载） |
| `templates/models.ejs` | 模型供应商目录（`/models`）                                         |
| `templates/agents.ejs` | 智能体与工具目录（`/agents`），运行时从 Worker API 拉取             |
| `templates/404.ejs`    | 仅英文的 404（不做语言化，因此不输出 hreflang）                     |
| `templates/partials/`  | `head`、`nav`、`footer`、`langSwitcher` 四个片段                    |
| `i18n/<lang>.json`     | 单语言的 `_meta`、`_shared`、`index`、`models`、`agents`、`_seo`    |
| `scripts/plaza/`       | 模型目录元数据、各语言模型文案、页面文案合并脚本                    |
| `scripts/build.js`     | 渲染 → HTML 压缩 → 内联 JS terser → Tailwind → sitemap/robots       |
| `scripts/build-preview-assets.py` | 从 App Store 上架图生成首页产品预览 WebP                  |
| `scripts/seo.js`       | SEO 辅助：社交图绝对化、JSON-LD `@graph`、按页计算 sitemap lastmod   |
| `scripts/check.js`     | 构建后不变量校验，改完文案必须跑                                    |
| `public/`              | favicon 全套、图片、`style.css`、`script.js`、`llms.txt`            |
| `edge-functions/geo/`  | 给浏览器返回访客国家，含 CORS 白名单                                |
| `edgeone.json`         | EdgeOne 构建命令与输出目录，`/zh*` → `/zh-hans                      | zh-hant` 的 301 |

## 广场

`/models` 与 `/agents` 是本地化的目录页面，和落地页共用同一套站点外壳（head、导航、页脚、
Tailwind 主题）。模型广场由 `scripts/plaza/data/models.json` 与各语言模型文案静态构建；
智能体广场运行时从 `https://mcp.foxterm.app/api/agents?lang=<locale>` 拉取目录，更新智能体
或工具只需部署 Worker，不必重新构建官网。页面 UI 文案在
`scripts/plaza/data/ui/<lang>.json`；`scripts/plaza/apply-i18n.js` 会把 UI、导航/页脚文案与
`_seo` 合并进 `i18n/<lang>.json`。API 约定、数据结构和扩展方式见
[docs/plazas.md](docs/plazas.md)。

## 约定

- 文案写成数组，构建时展平成点号 key：`hero.title = ["…", "…"]` 对应 `t["hero.title.0"]`、
  `t["hero.title.1"]`。缺失的 key 在构建时回退英文，所以新 key 可以先只加到 `en.json`，随后补翻译。
- 新增文案要覆盖全部 10 个语言包（或接受英文回退），然后跑 `npm run check`——它会报出任何从未被渲染的值。
- 站内链接自动加语言前缀（`/zh-hans/…`）；以 `http(s):`、`//`、`#` 开头的链接原样保留。
  因此跨产品与协议链接在 `config/site.json` 里写成绝对地址 `https://foxterm.app/…`。
- 下载入口只保留 App Store。`lang.storefront` 同时驱动 `templates/index.ejs` 的 `#download`
  区块和各语言的 JSON-LD `downloadUrl`；`script.js` 还会根据 `/geo` 返回的访客国家
  改写 App Store 商店。站点不再提供 macOS 公证版 DMG；`npm run check` 会在某语言的
  App Store 链接缺失/未本地化、或已移除的 DMG 链接重新出现时失败。
- 版权年份不写死：`script.js` 会把 `[data-copyright-year]` 改成 `2026–<当前年>`。
- hreflang 与 `x-default` 由 `config/langs` 生成，全部指向 `uchat.cn` 自己。
  UChat 的全部页面都托管在 `uchat.cn`，FoxTerm 不再提供单独的 `/uchat` 页面。
- 提示条只建议切换到 `uchat.cn` 上的对应语言版本。

## SEO

- `config/site.json` 的 `meta` 统一维护社交分享图（`ogImage` / `twitterImage`，1200×630）、
  图片尺寸与类型、`appIcon`、`appScreenshots` 与 `themeColor`；各语言的标题、描述和图片 alt
  仍放在 `i18n/<lang>.json` 的 `_seo` 中。社交图地址在构建时转为绝对 URL。
  `public/assets/og-image.png` 是分享图，`public/assets/uchat-ai-96.webp` 是导航/页脚的轻量 logo。
- `templates/partials/head.ejs` 输出显式 `<head>`、canonical、hreflang + `x-default`、
  每种其他语言一个 `og:locale:alternate`，以及 JSON-LD。
- `scripts/seo.js` 为每个页面生成一个 `@graph`：`WebSite`、`Organization`、页面主实体
  `SoftwareApplication` / `CollectionPage`（补齐绝对地址的 `image`、`screenshot`、`featureList`、
  `inLanguage`、`dateModified`），落地页额外有 `FAQPage`，广场页有 `BreadcrumbList`。
- `sitemap.xml` 的 `lastmod` 取该页面相关源文件（模板、partials、语言包、配置、广场数据）
  最近一次 git 提交日期；没有 git 时回退到构建日期。把 `site.lastmod` 设为固定日期可覆盖。
- `npm run check` 会校验 head、canonical、hreflang、meta description 长度（≤160）、
  社交图绝对地址、JSON-LD 实体类型，以及 404 的 `noindex`。

## 部署

腾讯云 EdgeOne 执行 `npm run build` 并托管 `./out`。`edge-functions/geo/index.ts` 提供 `/geo`，
其 CORS 白名单包含 `foxterm.app`、`foxterm.cn`、`uchat.cn`。本地没有 `/geo`，提示条会自动隐藏。
