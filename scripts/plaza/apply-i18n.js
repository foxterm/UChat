// Merge model / agent plaza page UI copy into the site i18n packs.
// Each page section also carries the site nav/footer strings (as other pages
// do), and _seo entries are derived from the page title + lede.
const fs = require("fs");
const path = require("path");
const { ROOT, readConfig } = require("../lib");

const CFG = readConfig();
const UI_DIR = path.join(__dirname, "data", "ui");
const PAGES = ["models", "agents"];
const HOME_NAV_HREFS = CFG.nav.index.links.map((link) => link.href);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

// Site copy leaves are arrays (e.g. "title": ["..."]); UI source files keep
// plain strings so they are easy to translate/edit.
function wrapStrings(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.map(wrapStrings);
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, child] of Object.entries(value)) {
      out[key] = wrapStrings(child);
    }
    return out;
  }
  return value;
}

for (const [code, lang] of Object.entries(CFG.langs)) {
  const file = path.join(ROOT, "i18n", `${code}.json`);
  const pack = JSON.parse(fs.readFileSync(file, "utf8"));
  const uiFile = fs.existsSync(path.join(UI_DIR, `${code}.json`))
    ? path.join(UI_DIR, `${code}.json`)
    : path.join(UI_DIR, "en.json");
  const ui = JSON.parse(fs.readFileSync(uiFile, "utf8"));

  for (const page of PAGES) {
    const copy = ui[page];
    // 广场页顶部导航按 href 与首页标签对齐（广场没有首页的 Preview 锚点）。
    const nav = clone(pack.index.nav);
    nav.links = CFG.nav.plaza.links.map((link) => {
      const homeHref = link.href.startsWith("/#")
        ? link.href.slice(1)
        : link.href;
      const index = HOME_NAV_HREFS.indexOf(homeHref);
      return index >= 0 && pack.index.nav.links[index]
        ? clone(pack.index.nav.links[index])
        : [homeHref];
    });
    pack[page] = {
      nav,
      footer: clone(pack.index.footer),
      ...wrapStrings(copy),
    };

    const seo = clone(pack._seo.index);
    const title = `${copy.title} · UChat AI`;
    const description = copy.lede;
    const pageRel = CFG.pages[page].path;
    const base = CFG.site.baseUrl.replace(/\/$/, "");
    const langDir = lang.dir === "/" ? "" : lang.dir.replace(/\/+$/, "");
    const url = base + langDir + pageRel;
    seo.title = title;
    seo.description = description;
    seo["og:title"] = title;
    seo["og:description"] = description;
    seo["og:url"] = url;
    seo["twitter:title"] = title;
    seo["twitter:description"] = description;
    seo.jsonld = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description,
      url,
      isPartOf: {
        "@type": "WebSite",
        name: "UChat AI",
        url: `${base}/`,
      },
    });
    pack._seo[page] = seo;
  }

  fs.writeFileSync(file, JSON.stringify(pack, null, 2) + "\n");
  console.log(`${code}: merged ${PAGES.join(", ")}`);
}
