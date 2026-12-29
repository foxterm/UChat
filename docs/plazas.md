# 模型广场与智能体广场

> 页面：<https://uchat.cn/models>、<https://uchat.cn/agents>。
> 模型广场由本站静态生成；智能体广场在浏览器端从 `https://mcp.foxterm.app/api/agents` 动态读取目录。
> 预览：![模型广场](model-plaza.png) ![智能体广场](agent-plaza.png)

## 页面

| 路径          | 说明                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| `GET /models` | 28 个模型供应商，按接入类型分类；显示默认端点、协议、API Key 环境变量与模型 ID。目录在构建时静态渲染。 |
| `GET /agents` | 当前 10 个智能体、36 个内置工具，按分类展示；可按参数名搜索。目录由页面 `fetch` Worker API 后渲染。          |

两个页面都随站点语言本地化（English、简体中文、繁體中文、日本語、Deutsch、Русский、Français、Español、한국어、Português (Brasil)），使用站点原有的导航、页脚、深色主题与 Tailwind 样式。搜索和分类筛选由 `public/assets/plaza.js` 在浏览器端完成。

当前内置工具包含第二批新增的 `html_query`（HTMLRewriter）、`domain_intel`、`dns_compare`、`json_query`、`graphql_introspect` 与 `screenshot`；其中 `screenshot` 使用 image.thum.io 公共渲染服务，不依赖 Browser Rendering 绑定。

## 智能体目录 API

智能体广场不把智能体与工具列表写进构建产物。页面读取 `config/site.json` 中的 `pages.agents.api`，请求：

```http
GET https://mcp.foxterm.app/api/agents?lang=<locale>
```

- `lang` 使用站点的语言代码（`en`、`zh-hans`、`zh-hant`、`ja`、`de`、`ru`、`fr`、`es`、`ko`、`pt-br`），也接受 `zh`、`zh-cn`、`pt` 等别名；未提供时按 `Accept-Language` 匹配，最终回退英文。
- 返回 JSON 包含 `version`、`kind`、`lang`、`agents`、`tools`、`agentCategories`、`toolCategories` 与 `counts`。智能体包含 ID、标题、描述、分类、图标、关键词、上游地址和 `searchText`；工具包含名称、分类、图标、参数、关键词和 `searchText`。
- 响应带 `Access-Control-Allow-Origin: *` 与 `Cache-Control: public, max-age=300, stale-while-revalidate=86400`。
- Worker 实现位于 App 仓库的 `MCP/cloudflare-workers/src/Agents/`：`AgentApi.ts`（请求处理与目录组装）、`AgentCatalog.ts`（智能体/工具元数据）、`AgentLocales.ts`（10 种语言文案）。语言解析和公共响应头在 `MCP/cloudflare-workers/src/SiteLocale.ts` 与 `src/PublicApi.ts`，路由在 `src/index.ts`，`/health` 会返回 `agentApi` 信息。
- 页面加载中、加载失败与重试的文案在 `scripts/plaza/data/ui/<lang>.json`，卡片和分类筛选按钮使用 `<template>` 由 `plaza.js` 克隆生成。

## 实现

| 文件                                     | 作用                                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| `scripts/plaza/data/models.json`         | 28 个供应商的元数据：分类、端点、协议、API Key 环境变量、模型 ID。            |
| `scripts/plaza/data/locales/<lang>.json` | 每个语言的模型目录文案：分类标题、供应商描述、端点说明。                      |
| `scripts/plaza/data/ui/<lang>.json`      | 每个语言的页面 UI 文案（标题、搜索、统计、标签、加载/错误、空结果提示）。     |
| `scripts/plaza/ProviderIcons.js`         | 供应商 SVG 图标，来自 App 的图标集。                                          |
| `scripts/plaza/index.js`                 | 把模型元数据与当前语言文案合并成模板所需的数据。                              |
| `scripts/plaza/apply-i18n.js`            | 把页面 UI、导航/页脚文案和 `_seo` 合并进 `i18n/<lang>.json`。                 |
| `templates/models.ejs`                   | 模型广场：静态供应商卡片、搜索与分类筛选。                                    |
| `templates/agents.ejs`                   | 智能体广场外壳、统计区、搜索、加载与错误状态、智能体/工具卡片模板。           |
| `public/assets/plaza.js`                 | 模型广场的静态搜索/筛选，以及智能体广场的 API 请求、卡片渲染和加载/错误状态。 |
| `i18n/<lang>.json`                       | 页面 `models`、`agents` 文案段，包含导航/页脚副本与 `_seo`。                  |
| `config/site.json`                       | `pages.agents.api` 指向智能体目录 API。                                       |

网站仓库不再保存 `agents.json` 与智能体语言文案。智能体与工具的展示数据由 Worker 提供。

## 同步 App

- **模型供应商目录**以 App 的 `Modules/Sources/Settings/Models/ModelProviderCatalog.swift` 为准。改动时同步 `scripts/plaza/data/models.json` 与 `scripts/plaza/data/locales/<lang>.json` 中对应供应商描述（10 种语言），再重新构建官网。
- **智能体与工具目录**以 Worker 的 `UPSTREAMS` 与 `LOCAL_TOOLS` 为准。新增上游智能体时同步 `src/config.ts` 的 `UPSTREAMS`/`UPSTREAM_GROUPS`；新增内置工具时在 `src/Tools/` 实现并注册到 `src/Tools/index.ts`；两种改动都要同步 `src/Agents/AgentCatalog.ts` 与 10 种语言的 `AgentLocales.ts`，然后部署 Worker。官网无需重新构建，API 缓存过期后页面即使用新目录。

## 扩展

- **新增模型供应商**：在 `scripts/plaza/data/models.json` 的 `providers` 增加条目，并在 10 个 `locales/<lang>.json` 的 `models.providers` 增加描述；需要图标时在 `ProviderIcons.js` 增加映射。
- **新增智能体或工具**：上游智能体在 `config.ts` 增加端点并加入 `UPSTREAM_GROUPS`；内置工具在 `src/Tools/` 实现并注册到 `Tools/index.ts`。两者都要在 `AgentCatalog.ts` 增加展示条目，并在 `AgentLocales.ts` 补齐 10 种语言文案；重新部署 Worker 即可。
- **新增分类**：模型分类在 `models.json` 增加条目；智能体/工具分类在 Worker 的 `AgentCatalog.ts` 增加条目。两种情况都要补齐 10 种语言文案。
- **新增语言**：添加 `i18n/<lang>.json`、`scripts/plaza/data/locales/<lang>.json`、`scripts/plaza/data/ui/<lang>.json`，加入 `config/site.json` 的 `langs`，然后运行 `node scripts/plaza/apply-i18n.js`；智能体广场还需要在 Worker 的 `AgentLocales.ts` 增加该语言文案。
- **修改页面文案**：编辑 `scripts/plaza/data/ui/<lang>.json`，重新运行 `node scripts/plaza/apply-i18n.js`，再构建站点。

## 验证

- `npm run build`
- `npm run check`
- `curl 'https://mcp.foxterm.app/api/agents?lang=zh-hans'` 检查 API 返回与 CORS。
- 浏览器验证 `/models` 的静态目录，以及 `/agents` 在多个语言下的显示、搜索、分类筛选、空结果提示和加载失败后的重试。
- 每个语言页面都应出现站点原有导航、页脚和语言切换器。
