# 模型广场与智能体广场

> 页面：<https://uchat.cn/models>、<https://uchat.cn/agents>。
> 模型广场在浏览器端从 `https://mcp.uchat.cn/api/models` 动态读取供应商目录；智能体广场仍由本站静态生成。
> 预览：![模型广场](model-plaza.png) ![智能体广场](agent-plaza.png)

## 页面

| 路径          | 说明                                                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------------------------------- |
| `GET /models` | 模型供应商目录：按接入类型分类，显示默认端点、协议、API Key 环境变量与模型 ID。目录由页面 `fetch` Worker API 后渲染。 |
| `GET /agents` | 5 个智能体、20 个内置工具，按分类展示；可按参数名搜索。                                                               |

两个页面都随站点语言本地化（English、简体中文、繁體中文、日本語、Deutsch、Русский、Français、Español、한국어、Português (Brasil)），使用站点原有的导航、页脚、深色主题与 Tailwind 样式。搜索和分类筛选由 `public/assets/plaza.js` 在浏览器端完成。

## 模型目录 API

模型广场不把供应商列表写进构建产物。页面读取 `config/site.json` 中的 `pages.models.api`，请求：

```http
GET https://mcp.uchat.cn/api/models?lang=<locale>
```

- `lang` 使用站点的语言代码（`en`、`zh-hans`、`zh-hant`、`ja`、`de`、`ru`、`fr`、`es`、`ko`、`pt-br`），也接受 `zh`、`zh-cn`、`pt` 等别名；未提供时按 `Accept-Language` 匹配，最终回退英文。
- 返回 JSON 包含 `version`、`kind`、`lang`、`providers`、`categories`、`counts` 与 `officialAppUrl`。每个供应商包含图标 SVG、端点、协议、API Key 环境变量、模型 ID、本地化描述和 `searchText`。
- 响应带 `Access-Control-Allow-Origin: *` 与 `Cache-Control: public, max-age=300, stale-while-revalidate=86400`。
- Worker 实现位于 App 仓库的 `MCP/cloudflare-workers/src/Models/`：`ModelApi.ts`（请求处理与目录组装）、`ModelCatalog.ts`（供应商元数据）、`ModelIcons.ts`（图标）、`ModelLocales.ts`（10 种语言文案）。路由在 `src/index.ts`，`/health` 会返回 `modelApi` 信息。
- 页面加载中、加载失败与重试的文案在 `scripts/plaza/data/ui/<lang>.json`，卡片和分类筛选按钮使用 `<template>` 由 `plaza.js` 克隆生成。

## 实现

| 文件                                     | 作用                                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| `templates/models.ejs`                   | 模型广场外壳、统计区、搜索/筛选、加载与错误状态、卡片模板。                   |
| `templates/agents.ejs`                   | 智能体与工具目录、静态卡片。                                                  |
| `scripts/plaza/data/agents.json`         | 5 个智能体与 20 个工具的元数据：分类、参数、上游地址、关键词。                |
| `scripts/plaza/data/locales/<lang>.json` | 每个语言的智能体/工具目录文案。                                               |
| `scripts/plaza/data/ui/<lang>.json`      | 每个语言的页面 UI 文案（标题、搜索、统计、标签、加载/错误、空结果提示）。     |
| `scripts/plaza/index.js`                 | 把智能体元数据与当前语言文案合并成模板所需的数据。                            |
| `scripts/plaza/apply-i18n.js`            | 把页面 UI、导航/页脚文案和 `_seo` 合并进 `i18n/<lang>.json`。                 |
| `public/assets/plaza.js`                 | 智能体静态目录的搜索/筛选，以及模型广场的 API 请求、卡片渲染和加载/错误状态。 |
| `i18n/<lang>.json`                       | 页面 `models`、`agents` 文案段，包含导航/页脚副本与 `_seo`。                  |
| `config/site.json`                       | `pages.models.api` 指向模型目录 API。                                         |

## 同步 App

模型供应商目录以 App 的 `Modules/Sources/Settings/Models/ModelProviderCatalog.swift` 为准。公开展示数据由 Worker 提供，改动 App 的供应商目录时请同步：

1. `MCP/cloudflare-workers/src/Models/ModelCatalog.ts` 中的 ID、名称、分类、端点、协议、API Key 环境变量与模型 ID；
2. `MCP/cloudflare-workers/src/Models/ModelLocales.ts` 中对应供应商的 10 种语言描述；
3. 需要图标时在 `MCP/cloudflare-workers/src/Models/ModelIcons.ts` 增加映射；
4. 部署 Worker。官网无需重新构建，API 缓存过期后页面即使用新目录。

网站仓库不再保存 `models.json` 与 `ProviderIcons.js`。智能体与工具的展示元数据仍保存在 `scripts/plaza/data/agents.json` 与各语言文案文件中，由站点静态渲染。

## 扩展

- **新增模型供应商**：在 Worker 的 `ModelCatalog.ts` 的 `providers` 增加条目，并在 `ModelLocales.ts` 的 10 种语言文案中增加描述；需要图标时更新 `ModelIcons.ts`。重新部署 Worker 即可。
- **新增模型分类**：在 Worker 的 `ModelCatalog.ts` 的 `categories` 增加条目，再补齐 10 种语言文案。
- **新增智能体分类**：在 `scripts/plaza/data/agents.json` 的分类表增加条目，再补齐 10 个 `locales/<lang>.json` 文案。
- **新增语言**：添加 `i18n/<lang>.json`、`scripts/plaza/data/locales/<lang>.json`、`scripts/plaza/data/ui/<lang>.json`，加入 `config/site.json` 的 `langs`，然后运行 `node scripts/plaza/apply-i18n.js`；如需卡片描述翻译，再同步 Worker 的 `ModelLocales.ts`。
- **修改页面文案**：编辑 `scripts/plaza/data/ui/<lang>.json`，重新运行 `node scripts/plaza/apply-i18n.js`，再构建站点。

## 验证

- `npm run build`
- `npm run check`
- `curl 'https://mcp.uchat.cn/api/models?lang=zh-hans'` 检查 API 返回与 CORS。
- 浏览器验证 `/models`、`/agents` 在多个语言下的显示、搜索、分类筛选与空结果提示；模型广场还应验证加载失败后的重试。
- 每个语言页面都应出现站点原有导航、页脚和语言切换器。
