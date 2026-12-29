# 模型广场与智能体广场

> 页面：<https://uchat.cn/models>、<https://uchat.cn/agents>。
> 实现位于本仓库；`MCP/cloudflare-workers` 现在是私有 MCP 网关，不再提供任何展示页面。
>
> 预览：![模型广场](model-plaza.png) ![智能体广场](agent-plaza.png)

## 页面

| 路径 | 说明 |
| --- | --- |
| `GET /models` | 28 个模型供应商，按接入类型分类；显示默认端点、协议、API Key 环境变量与模型 ID。 |
| `GET /agents` | 5 个智能体、20 个内置工具，按分类展示；可按参数名搜索。 |

两个页面都随站点语言本地化（English、简体中文、繁體中文、日本語、Deutsch、Русский、Français、Español、한국어、Português (Brasil)），使用站点原有的导航、页脚、深色主题与 Tailwind 样式。搜索和分类筛选由 `public/assets/plaza.js` 在浏览器端完成。

## 实现

| 文件 | 作用 |
| --- | --- |
| `scripts/plaza/data/models.json` | 28 个供应商的元数据：分类、端点、协议、API Key 环境变量、模型 ID。 |
| `scripts/plaza/data/agents.json` | 5 个智能体与 20 个工具的元数据：分类、参数、上游地址、关键词。 |
| `scripts/plaza/data/locales/<lang>.json` | 每个语言的目录文案：分类、供应商描述、端点说明、智能体/工具标题与描述。 |
| `scripts/plaza/data/ui/<lang>.json` | 每个语言的页面 UI 文案（标题、搜索、统计、标签、空结果提示）。 |
| `scripts/plaza/ProviderIcons.js` | 供应商 SVG 图标，来自 App 的图标集。 |
| `scripts/plaza/index.js` | 把元数据与当前语言文案合并成模板所需的数据。 |
| `scripts/plaza/apply-i18n.js` | 把页面 UI、导航/页脚文案和 `_seo` 合并进 `i18n/<lang>.json`。 |
| `templates/models.ejs`、`templates/agents.ejs` | 使用站点 `head`、`nav`、`footer`、背景与 Tailwind 的页面模板。 |
| `public/assets/plaza.js` | 搜索与分类筛选。 |
| `i18n/<lang>.json` | 页面 `models`、`agents` 文案段，包含导航/页脚副本与 `_seo`。 |

## 同步 App

模型供应商目录以 App 的 `Modules/Sources/Settings/Models/ModelProviderCatalog.swift` 为准。改动 App 的供应商目录时，请同步：

1. `scripts/plaza/data/models.json` 中的 ID、名称、端点、协议、API Key 环境变量；
2. `scripts/plaza/data/locales/<lang>.json` 中对应供应商的描述（10 种语言）。

智能体与工具的展示元数据保存在 `scripts/plaza/data/agents.json` 与各语言文案文件中；本仓库不再从 Worker 动态读取目录。

## 扩展

- **新增供应商**：在 `models.json` 的 `providers` 增加条目，并在 10 个 `locales/<lang>.json` 的 `models.providers` 增加描述；需要图标时在 `ProviderIcons.js` 增加映射。
- **新增分类**：在 `models.json` 的 `categories` 或 `agents.json` 的分类表增加条目，再补齐 10 个语言文案。
- **新增语言**：添加 `i18n/<lang>.json`、`scripts/plaza/data/locales/<lang>.json`、`scripts/plaza/data/ui/<lang>.json`，加入 `config/site.json` 的 `langs`，然后运行 `node scripts/plaza/apply-i18n.js`。
- **修改页面文案**：编辑 `scripts/plaza/data/ui/<lang>.json`，重新运行 `node scripts/plaza/apply-i18n.js`，再构建站点。

## 验证

- `npm run build`
- `npm run check`
- 浏览器验证 `/models`、`/agents` 在多个语言下的显示、搜索、分类筛选与空结果提示。
- 每个语言页面都应出现站点原有导航、页脚和语言切换器。
