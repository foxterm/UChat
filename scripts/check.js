// check.js：校验 out/ 构建产物（完全独立，不访问上级目录）
// - i18n 覆盖：语言包每个值必须渲染进对应 out 页面
// - 泄漏检查：无未渲染 EJS 标签 / undefined
// - sitemap 条数、URL 无双斜杠、robots、静态资源、tailwind 产物
// - minify 断言：HTML 无注释残留、无空白行；语言包值无 \n、无连续空格
// - 外链断言：协议/关于/联系等站内不存在的页面必须指向 FoxTerm 官网
// 用法：node scripts/check.js   （退出码 0=通过，1=有差异）
const fs = require("fs");
const path = require("path");
const { ROOT, readConfig, parseHtml, collapse } = require("./lib");

const CFG = readConfig();
const LANGS = Object.entries(CFG.langs);
const PAGES = Object.entries(CFG.pages);
const OUT = path.join(ROOT, CFG.site.outputDir || "out");

function outPath(code, pageName) {
  const dir = CFG.langs[code].dir === "/" ? "" : CFG.langs[code].dir;
  return path.join(
    OUT,
    dir,
    pageName === "index" ? "index.html" : pageName + ".html",
  );
}

const packs = {};
for (const [code] of LANGS)
  packs[code] = JSON.parse(
    fs.readFileSync(path.join(ROOT, "i18n", code + ".json"), "utf8"),
  );

function flatten(obj, prefix = "", out = {}) {
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => {
      if (v !== null && v !== undefined) flatten(v, `${prefix}.${i}`, out);
    });
    return out;
  }
  if (obj && typeof obj === "object") {
    for (const k of Object.keys(obj))
      flatten(obj[k], prefix ? `${prefix}.${k}` : k, out);
    return out;
  }
  if (prefix) out[prefix] = obj;
  return out;
}

const issues = [];
let htmlCount = 0;

// 1) i18n 覆盖 + 泄漏 + lang + title
for (const [pageName, cfg] of PAGES) {
  for (const [code] of LANGS) {
    if (code !== CFG.site.defaultLang && !cfg.localized) continue;
    htmlCount++;
    const out = outPath(code, pageName);
    if (!fs.existsSync(out)) {
      issues.push(`[缺失] ${code}/${pageName} 生成文件不存在`);
      continue;
    }
    const raw = fs.readFileSync(out, "utf8");

    // 泄漏检查
    if (/<%=|<%[-=]?/.test(raw))
      issues.push(`[泄漏] ${code}/${pageName} 存在未渲染的 EJS 标签`);
    if (/undefined/.test(raw))
      issues.push(`[泄漏] ${code}/${pageName} 存在 undefined 值`);

    // i18n 覆盖：每个语义化 key 的值必须出现在 out 中（先做 HTML 实体解码再匹配）
    const htmlText = raw
      .replace(/&#34;/g, '"')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&nbsp;/g, "\u00A0");
    const flat = flatten(packs[code][pageName] || {});
    for (const [key, val] of Object.entries(flat)) {
      if (typeof val !== "string" || !val.trim()) continue;
      const v = collapse(val);
      if (!htmlText.includes(v))
        issues.push(
          `[覆盖] ${code}/${pageName} ${key} 未渲染进产物："${v.slice(0, 50)}"`,
        );
    }

    // html lang
    const oHtml = parseHtml(raw).childNodes.find((n) => n.tagName === "html");
    const oLang = oHtml && oHtml.attrs.find((a) => a.name === "lang");
    if ((oLang && oLang.value) !== CFG.langs[code].htmlLang) {
      issues.push(
        `[lang] ${code}/${pageName} out="${oLang && oLang.value}" 期望 "${CFG.langs[code].htmlLang}"`,
      );
    }

    // title（对照语言包 _seo，实体解码后比较）
    if (cfg.localized && packs[code]._seo && packs[code]._seo[pageName]) {
      const expected = packs[code]._seo[pageName].title;
      const m = /<title>([\s\S]*?)<\/title>/.exec(raw);
      const outTitle = m
        ? m[1]
            .replace(/&#34;/g, '"')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&apos;/g, "'")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
        : "";
      if (expected && collapse(outTitle) !== collapse(expected)) {
        issues.push(
          `[title] ${code}/${pageName} out="${outTitle}" vs 语言包="${expected}"`,
        );
      }
    }
  }
}

// 2) sitemap 与 robots
const sitemapPages = PAGES.filter(([, c]) => c.sitemap).length;
const sitemapExpected = LANGS.length * sitemapPages;
if (!fs.existsSync(path.join(OUT, "sitemap.xml")))
  issues.push("[缺失] sitemap.xml");
else {
  const sm = fs.readFileSync(path.join(OUT, "sitemap.xml"), "utf8");
  const urlCount = (sm.match(/<url>/g) || []).length;
  if (urlCount !== sitemapExpected)
    issues.push(`[sitemap] 期望 ${sitemapExpected} 条 URL，实际 ${urlCount}`);
  if (!sm.includes(CFG.site.baseUrl)) issues.push("[sitemap] 缺少站点域名");
  if (/https?:\/\/[^/]+\/\//.test(sm)) issues.push("[sitemap] 存在双斜杠 URL");
  for (const m of sm.matchAll(/<lastmod>([^<]+)<\/lastmod>/g))
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m[1]))
      issues.push(`[sitemap] lastmod 不是 YYYY-MM-DD：${m[1]}`);
  for (const [pageName, cfg] of PAGES) {
    if (!cfg.sitemap) continue;
    for (const [code] of LANGS) {
      const pageRel = pageName === "index" ? "" : cfg.path;
      const base =
        CFG.langs[code].dir === "/"
          ? ""
          : CFG.langs[code].dir.replace(/\/+$/, "");
      const expect =
        CFG.site.baseUrl.replace(/\/$/, "") +
        base +
        pageRel +
        (pageRel ? "" : "/");
      if (!sm.includes(`>${expect}</loc>`))
        issues.push(`[sitemap] 缺少 ${code} ${pageName}: ${expect}`);
    }
  }
}
if (!fs.existsSync(path.join(OUT, "robots.txt")))
  issues.push("[缺失] robots.txt");

// 3) 静态资源
for (const f of CFG.site.copyFiles)
  if (!fs.existsSync(path.join(OUT, f))) issues.push(`[静态] 缺失 ${f}`);
for (const d of CFG.site.copyDirs)
  if (!fs.existsSync(path.join(OUT, d))) issues.push(`[静态] 缺失目录 ${d}`);

// 4) minify 断言
{
  const tw = path.join(OUT, CFG.site.tailwind.output);
  if (!fs.existsSync(tw))
    issues.push("[静态] 缺失 tailwind 编译产物 " + CFG.site.tailwind.output);
  else if (!fs.readFileSync(tw, "utf8").includes("--tw"))
    issues.push("[静态] tailwind.min.css 内容异常（非编译产物）");
  const probe = fs.readFileSync(outPath("en", "index"), "utf8");
  if (/<!--/.test(probe)) issues.push("[minify] HTML 残留注释");
  if (/^\s*$/m.test(probe)) issues.push("[minify] HTML 残留空白行");
}

// 5) 语言包值压缩断言
{
  const bad = [];
  for (const [code] of LANGS) {
    (function walk(o, kp) {
      if (typeof o === "string") {
        if (/\n/.test(o)) bad.push(`${code} ${kp} 含换行`);
        else if (/ {2,}/.test(o)) bad.push(`${code} ${kp} 含连续空格`);
      } else if (Array.isArray(o))
        o.forEach((v, i) => walk(v, kp + "[" + i + "]"));
      else if (o && typeof o === "object")
        for (const k of Object.keys(o)) walk(o[k], kp ? kp + "." + k : k);
    })(packs[code], "");
  }
  if (bad.length)
    issues.push(
      "[i18n] 语言包值未压缩: " +
        bad.slice(0, 5).join("; ") +
        (bad.length > 5 ? " …共 " + bad.length + " 处" : ""),
    );
}

// 5b) 广场目录文案：每种语言都要有与英文同结构的局部文案与页面 UI 文案
{
  function leafKeys(obj, prefix = "", out = []) {
    if (Array.isArray(obj)) {
      obj.forEach((v, i) =>
        leafKeys(v, prefix ? prefix + "." + i : String(i), out),
      );
    } else if (obj && typeof obj === "object") {
      for (const key of Object.keys(obj))
        leafKeys(obj[key], prefix ? prefix + "." + key : key, out);
    } else {
      out.push(prefix);
    }
    return out;
  }
  const plazaRoot = path.join(ROOT, "scripts", "plaza", "data");
  for (const dir of ["locales", "ui"]) {
    const en = JSON.parse(
      fs.readFileSync(path.join(plazaRoot, dir, "en.json"), "utf8"),
    );
    const expected = leafKeys(en).sort().join("\n");
    for (const [code] of LANGS) {
      const file = path.join(plazaRoot, dir, `${code}.json`);
      if (!fs.existsSync(file)) {
        issues.push(`[广场] 缺少 ${dir}/${code}.json`);
        continue;
      }
      const actual = leafKeys(JSON.parse(fs.readFileSync(file, "utf8")))
        .sort()
        .join("\n");
      if (actual !== expected)
        issues.push(`[广场] ${dir}/${code}.json 与英文文案结构不一致`);
    }
  }
}

// 5c) 模型广场保持静态渲染；智能体广场必须通过 Worker API 动态加载
{
  const agentsApi = CFG.pages.agents && CFG.pages.agents.api;
  if (!agentsApi)
    issues.push("[智能体广场] config/site.json 缺少 pages.agents.api");
  for (const [code] of LANGS) {
    const modelsRaw = fs.readFileSync(outPath(code, "models"), "utf8");
    if (!modelsRaw.includes('data-plaza-card="providers"'))
      issues.push(`[模型广场] ${code}/models 缺少静态供应商卡片`);
    const agentsRaw = fs.readFileSync(outPath(code, "agents"), "utf8");
    if (agentsApi && !agentsRaw.includes(`data-api-url="${agentsApi}"`))
      issues.push(`[智能体广场] ${code}/agents 未绑定 API ${agentsApi}`);
    if (!agentsRaw.includes("data-plaza-card-template"))
      issues.push(`[智能体广场] ${code}/agents 缺少卡片模板`);
  }
}

// 6) 外链约定：本站只存在 index/models/agents/404；协议·关于·联系等一律外链 FoxTerm 官网，
//    产物里不允许出现指向本站不存在页面的死链
{
  const foxtermBase = "https://foxterm.app";
  const internalFooterPages = ["/models", "/agents"];
  for (const l of CFG.footer.links.index)
    if (!internalFooterPages.includes(l.href) && !/^https:\/\//i.test(l.href))
      issues.push(
        `[外链] 页脚 ${l.key} 应为站内 /models、/agents 或 https 外链，实际 ${l.href}`,
      );
  for (const page of internalFooterPages)
    if (!CFG.footer.links.index.some((l) => l.href === page))
      issues.push(`[页脚] 缺少站内链接 ${page}`);
  for (const [code] of LANGS) {
    const prefix =
      CFG.langs[code].dir === "/"
        ? ""
        : CFG.langs[code].dir.replace(/\/+$/, "");
    for (const page of ["index", "models", "agents"]) {
      const raw = fs.readFileSync(outPath(code, page), "utf8");
      const footer = /<footer\b[^>]*>([\s\S]*?)<\/footer>/i.exec(raw);
      if (!footer) {
        issues.push(`[页脚] ${code}/${page} 缺少 footer`);
        continue;
      }
      for (const target of ["models", "agents"]) {
        const href = `href="${prefix}/${target}"`;
        if (!footer[1].includes(href))
          issues.push(
            `[页脚] ${code}/${page} 缺少本地化链接 ${prefix}/${target}`,
          );
      }
    }
  }
  const deadPages = ["/about", "/contact", "/privacy", "/terms", "/uchat"];
  for (const [code] of LANGS) {
    const raw = fs.readFileSync(outPath(code, "index"), "utf8");
    for (const dead of deadPages)
      if (new RegExp(`href="${dead}["/]`).test(raw))
        issues.push(`[死链] ${code}/index 指向本站不存在的 ${dead}`);
    if (!raw.includes(`${foxtermBase}/privacy`))
      issues.push(`[外链] ${code}/index 缺少 FoxTerm 隐私政策外链`);
    if (!raw.includes(`${foxtermBase}/terms`))
      issues.push(`[外链] ${code}/index 缺少 FoxTerm 服务条款外链`);
    if (
      raw.includes("UChat.dmg") ||
      raw.includes("Notarized Edition for macOS")
    )
      issues.push(`[外链] ${code}/index 不应再出现公证版 DMG 下载`);
    if (
      !raw.includes(
        `href="https://apps.apple.com/${CFG.langs[code].storefront}/app/uchat-ai/id6503210454"`,
      )
    )
      issues.push(
        `[外链] ${code}/index 缺少本地化 App Store 链接（${CFG.langs[code].storefront}）`,
      );
  }
}

// 7) SEO 断言：显式 head、canonical、hreflang、绝对社交图、结构化数据
{
  const base = CFG.site.baseUrl.replace(/\/$/, "");
  const expectedOgImage = base + CFG.meta.ogImage;
  const expectedTwitterImage = base + CFG.meta.twitterImage;
  const expectedTypesByPage = {
    index: ["WebSite", "Organization", "SoftwareApplication", "FAQPage"],
    models: ["WebSite", "Organization", "CollectionPage", "BreadcrumbList"],
    agents: ["WebSite", "Organization", "CollectionPage", "BreadcrumbList"],
  };

  for (const [code] of LANGS) {
    for (const page of ["index", "models", "agents"]) {
      const raw = fs.readFileSync(outPath(code, page), "utf8");
      const label = `${code}/${page}`;
      const head = /<head[\s>][\s\S]*?<\/head>/i.exec(raw);
      if (!head) {
        issues.push(`[SEO] ${label} 缺少 <head>…</head>`);
        continue;
      }
      const h = head[0];

      const prefix =
        CFG.langs[code].dir === "/"
          ? ""
          : CFG.langs[code].dir.replace(/\/+$/, "");
      const pageRel = page === "index" ? "" : CFG.pages[page].path;
      const canonical = base + prefix + pageRel + (pageRel ? "" : "/");

      const canonicalTag = /<link rel="canonical" href="([^"]*)"/.exec(h);
      if (!canonicalTag || canonicalTag[1] !== canonical)
        issues.push(
          `[SEO] ${label} canonical=${canonicalTag && canonicalTag[1]} 期望 ${canonical}`,
        );

      const alts = [
        ...h.matchAll(
          /<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g,
        ),
      ];
      if (alts.length !== LANGS.length + 1)
        issues.push(
          `[SEO] ${label} hreflang 数量 ${alts.length}，期望 ${LANGS.length + 1}`,
        );
      for (const [, lang, href] of alts)
        if (!/^https:\/\//i.test(href))
          issues.push(`[SEO] ${label} hreflang=${lang} 不是绝对地址：${href}`);

      if ((raw.match(/<h1[\s>]/gi) || []).length !== 1)
        issues.push(`[SEO] ${label} <h1> 数量不是 1`);

      const desc = /<meta name="description" content="([^"]*)"/.exec(h);
      if (!desc || !desc[1].trim())
        issues.push(`[SEO] ${label} 缺少 meta description`);
      else if (desc[1].length > 160)
        issues.push(
          `[SEO] ${label} meta description 过长：${desc[1].length} > 160`,
        );

      const ogImage = /<meta property="og:image" content="([^"]*)"/.exec(h);
      if (!ogImage || ogImage[1] !== expectedOgImage)
        issues.push(
          `[SEO] ${label} og:image=${ogImage && ogImage[1]} 期望 ${expectedOgImage}`,
        );
      const twImage = /<meta name="twitter:image" content="([^"]*)"/.exec(h);
      if (!twImage || twImage[1] !== expectedTwitterImage)
        issues.push(
          `[SEO] ${label} twitter:image=${twImage && twImage[1]} 期望 ${expectedTwitterImage}`,
        );
      const altCount = (h.match(/property="og:locale:alternate"/g) || [])
        .length;
      if (altCount !== LANGS.length - 1)
        issues.push(
          `[SEO] ${label} og:locale:alternate 数量 ${altCount}，期望 ${LANGS.length - 1}`,
        );

      const ld =
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i.exec(h);
      if (!ld) issues.push(`[SEO] ${label} 缺少 JSON-LD`);
      else {
        try {
          const data = JSON.parse(ld[1]);
          const nodes = Array.isArray(data["@graph"]) ? data["@graph"] : [data];
          const types = nodes.map((n) => n && n["@type"]);
          for (const type of expectedTypesByPage[page])
            if (!types.includes(type))
              issues.push(`[SEO] ${label} JSON-LD 缺少 ${type}`);
          if (page === "index") {
            const faq = nodes.find((n) => n && n["@type"] === "FAQPage");
            if (
              !faq ||
              !Array.isArray(faq.mainEntity) ||
              !faq.mainEntity.length
            )
              issues.push(`[SEO] ${label} FAQPage 无问答条目`);
          }
        } catch (e) {
          issues.push(`[SEO] ${label} JSON-LD 无法解析：${e.message}`);
        }
      }
    }
  }

  const notFound = fs.readFileSync(path.join(OUT, "404.html"), "utf8");
  if (!/<meta name="robots" content="noindex, nofollow">/.test(notFound))
    issues.push("[SEO] 404 缺少 noindex");
  if (!notFound.includes(`property="og:image" content="${expectedOgImage}"`))
    issues.push("[SEO] 404 og:image 不是绝对地址");
}

if (issues.length) {
  console.log(`check 未通过：${issues.length} 处差异`);
  issues.forEach((i) => console.log("  " + i));
  process.exit(1);
} else {
  console.log(
    `check 通过：${htmlCount} 个页面内容完整（${LANGS.length} 语言 × ${sitemapPages} 页 sitemap、静态资源、minify、语言包压缩、外链约定、SEO 元数据/结构化数据），无泄漏/缺失`,
  );
  process.exit(0);
}
