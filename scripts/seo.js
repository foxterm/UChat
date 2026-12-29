// seo.js：SEO 共用逻辑
// - 社交分享图片绝对化（Open Graph / Twitter 要求绝对 URL）
// - 基于语言包生成 JSON-LD 结构化数据（WebSite / Organization / FAQPage / BreadcrumbList）
// - 按源文件 git 提交日期计算 sitemap lastmod（无 git 时回退到构建日期）
const { execFileSync } = require("child_process");

function trimSlash(value) {
  return String(value).replace(/\/+$/, "");
}

// 把站内地址转成绝对 URL
function absUrl(baseUrl, value) {
  if (!value) return value;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return "https:" + value;
  return trimSlash(baseUrl) + (value.startsWith("/") ? value : "/" + value);
}

// 合并 config.meta 中统一的社交分享图配置并绝对化；
// 各语言的 _seo 只保留标题 / 描述 / 图片 alt 等文案，不再重复维护图片地址。
function resolveSeo(seo, meta, baseUrl, canonicalUrl) {
  const out = { ...seo };
  out["og:type"] = out["og:type"] || meta.ogType;
  out["og:site_name"] = out["og:site_name"] || meta.ogSiteName;
  out["og:url"] = canonicalUrl;
  out["twitter:card"] = out["twitter:card"] || meta.twitterCard;

  if (meta.ogImage) {
    out["og:image"] = absUrl(baseUrl, meta.ogImage);
    if (meta.ogImageWidth) out["og:image:width"] = String(meta.ogImageWidth);
    if (meta.ogImageHeight) out["og:image:height"] = String(meta.ogImageHeight);
    if (meta.ogImageType) out["og:image:type"] = meta.ogImageType;
  } else if (out["og:image"]) {
    out["og:image"] = absUrl(baseUrl, out["og:image"]);
  }

  if (meta.twitterImage)
    out["twitter:image"] = absUrl(baseUrl, meta.twitterImage);
  else if (out["twitter:image"])
    out["twitter:image"] = absUrl(baseUrl, out["twitter:image"]);

  return out;
}

// 依次读取某前缀下的所有片段（语言包里的数组被扁平化成 key.0 / key.1 / …）
function joinParts(t, prefix) {
  const parts = [];
  for (let i = 0; ; i++) {
    const value = t[`${prefix}.${i}`];
    if (value === undefined) break;
    parts.push(String(value));
  }
  return parts.join(" ").trim();
}

// 首页 features / whatsNew 卡片标题 → SoftwareApplication.featureList
function featureList(t) {
  const out = [];
  for (const prefix of ["features.cards", "whatsNew.cards"]) {
    for (let i = 0; ; i++) {
      const value = t[`${prefix}.${i}.title.0`];
      if (value === undefined) break;
      out.push(String(value));
    }
  }
  return out;
}

// 首页 FAQ → FAQPage.mainEntity
function faqItems(t) {
  const out = [];
  for (let i = 0; ; i++) {
    if (t[`faq.items.${i}.q.0`] === undefined) break;
    const question = joinParts(t, `faq.items.${i}.q`);
    const answer = joinParts(t, `faq.items.${i}.a`);
    if (question && answer) {
      out.push({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      });
    }
  }
  return out;
}

// 生成 @graph：站点 / 组织 / 页面主实体 / FAQ / 面包屑
function buildJsonLd({
  seo,
  pageName,
  lang,
  t,
  site,
  meta,
  organization,
  languages,
  canonicalUrl,
  lastmod,
}) {
  const baseUrl = trimSlash(site.baseUrl);
  const websiteId = `${baseUrl}/#website`;
  const organizationId = `${baseUrl}/#organization`;
  const org = organization || {};
  const graph = [];

  graph.push({
    "@type": "WebSite",
    "@id": websiteId,
    url: `${baseUrl}/`,
    name: site.brand || "UChat AI",
    inLanguage: languages,
    publisher: { "@id": organizationId },
  });

  graph.push({
    "@type": "Organization",
    "@id": organizationId,
    name: org.name || "FoxTerm",
    url: org.url || "https://foxterm.app/",
    ...(org.logo ? { logo: absUrl(baseUrl, org.logo) } : {}),
    ...(org.sameAs && org.sameAs.length ? { sameAs: org.sameAs } : {}),
  });

  let page = null;
  if (seo.jsonld) {
    try {
      page = JSON.parse(seo.jsonld);
    } catch (e) {
      page = null;
    }
  }

  if (page) {
    delete page["@context"];
    const isApp = page["@type"] === "SoftwareApplication";
    page["@id"] = `${canonicalUrl}${isApp ? "#app" : "#webpage"}`;
    page.url = canonicalUrl;
    page.inLanguage = lang.htmlLang;
    page.isPartOf = { "@id": websiteId };
    if (page.publisher) page.publisher = { "@id": organizationId };
    if (page.author) page.author = { "@id": organizationId };

    if (isApp) {
      const icon = meta.appIcon || org.logo;
      if (icon) page.image = absUrl(baseUrl, icon);
      if (Array.isArray(meta.appScreenshots) && meta.appScreenshots.length) {
        page.screenshot = meta.appScreenshots.map((shot) =>
          absUrl(baseUrl, shot),
        );
      }
      const features = featureList(t);
      if (features.length) page.featureList = features;
      if (lastmod) page.dateModified = lastmod;
      if (page.offers && typeof page.offers === "object") {
        page.offers = {
          ...page.offers,
          availability: "https://schema.org/InStock",
        };
      }
    }

    graph.push(page);
  }

  const faq = faqItems(t);
  if (faq.length) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${canonicalUrl}#faq`,
      url: canonicalUrl,
      inLanguage: lang.htmlLang,
      isPartOf: { "@id": websiteId },
      mainEntity: faq,
    });
  }

  if (pageName === "models" || pageName === "agents") {
    const breadcrumbId = `${canonicalUrl}#breadcrumb`;
    graph.push({
      "@type": "BreadcrumbList",
      "@id": breadcrumbId,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: t["nav.logo.0"] || site.brand || "UChat AI",
          item: `${baseUrl}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: t["title.0"] || (page && page.name) || "",
          item: canonicalUrl,
        },
      ],
    });
    if (page) page.breadcrumb = { "@id": breadcrumbId };
  }

  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
}

// git log 中触及给定路径的最近一次提交日期（YYYY-MM-DD）；无 git / 无历史返回 null
function gitLastModified(root, relativePaths) {
  try {
    const out = execFileSync(
      "git",
      ["log", "-1", "--format=%cs", "--", ...relativePaths],
      {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      },
    ).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null;
  } catch (e) {
    return null;
  }
}

module.exports = {
  absUrl,
  resolveSeo,
  buildJsonLd,
  gitLastModified,
};
