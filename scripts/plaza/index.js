// Model / agent plaza data. The Worker no longer serves these catalogs; the
// static site renders them as localized pages from the metadata below plus the
// per-locale copy in data/locales/<locale>.json.
const fs = require("fs");
const path = require("path");
const { readConfig } = require("../lib");
const { PROVIDER_ICONS } = require("./ProviderIcons");

const CFG = readConfig();
const DATA_DIR = path.join(__dirname, "data");
const modelsMeta = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, "models.json"), "utf8"),
);
const agentsMeta = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, "agents.json"), "utf8"),
);

const localeCache = new Map();

function mergeDeep(base, override) {
  if (base === null || typeof base !== "object") {
    return override === undefined ? base : override;
  }
  if (override === null || typeof override !== "object") return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (
      value !== null &&
      typeof value === "object" &&
      base[key] !== null &&
      typeof base[key] === "object"
    ) {
      out[key] = mergeDeep(base[key], value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

function localeData(locale) {
  if (localeCache.has(locale)) return localeCache.get(locale);
  const en = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "locales", "en.json"), "utf8"),
  );
  const file = path.join(DATA_DIR, "locales", `${locale}.json`);
  let data = en;
  if (fs.existsSync(file)) {
    data = mergeDeep(en, JSON.parse(fs.readFileSync(file, "utf8")));
  }
  localeCache.set(locale, data);
  return data;
}

function searchText(parts) {
  return parts.filter(Boolean).join(" ").toLowerCase();
}

function buildModels(locale) {
  const loc = localeData(locale);
  const storefront =
    (CFG.langs[locale] && CFG.langs[locale].storefront) || "us";
  const categoryById = new Map(
    modelsMeta.categories.map((category) => [category.id, category]),
  );
  const categoryTitle = (id) => loc.models.categories[id]?.title || id;

  const providers = modelsMeta.providers.map((provider) => {
    const text = loc.models.providers[provider.id] || {};
    const category = categoryById.get(provider.category);
    const protocols = provider.protocols || [];
    const baseUrl = provider.baseUrl || "";
    const endpointNote = text.endpointNote || "";
    return {
      id: provider.id,
      name: provider.name,
      category: provider.category,
      categoryTitle: categoryTitle(provider.category),
      baseUrl,
      endpointNote,
      protocols,
      apiKeyEnv: provider.apiKeyEnv || "",
      fixedModelId: provider.fixedModelId || "",
      description: text.description || "",
      iconSvg: PROVIDER_ICONS[provider.id] || "",
      icon: category?.icon || "🧠",
      searchText: searchText([
        provider.id,
        provider.name,
        provider.category,
        categoryTitle(provider.category),
        baseUrl,
        endpointNote,
        protocols.join(" "),
        provider.apiKeyEnv,
        provider.fixedModelId,
        text.description,
      ]),
    };
  });

  const protocolCount = new Set(
    modelsMeta.providers.flatMap((provider) => provider.protocols || []),
  ).size;

  return {
    kind: "models",
    providers,
    categories: modelsMeta.categories.map((category) => ({
      id: category.id,
      icon: category.icon,
      title: categoryTitle(category.id),
      count: providers.filter((provider) => provider.category === category.id)
        .length,
    })),
    counts: {
      providers: providers.length,
      categories: modelsMeta.categories.length,
      protocols: protocolCount,
      local: providers.filter((provider) => provider.category === "local")
        .length,
    },
    // models.json keeps the canonical /us/ URL; expose this locale's storefront.
    officialAppUrl: modelsMeta.officialApp.url.replace(
      /\/[a-z]{2}(?=\/app\/)/i,
      `/${storefront}`,
    ),
  };
}

function buildAgents(locale) {
  const loc = localeData(locale);
  const agentCategoryById = new Map(
    agentsMeta.agentCategories.map((category) => [category.id, category]),
  );
  const toolCategoryById = new Map(
    agentsMeta.toolCategories.map((category) => [category.id, category]),
  );
  const agentCategoryTitle = (id) => loc.agents.agentCategories[id]?.title || id;
  const toolCategoryTitle = (id) => loc.agents.toolCategories[id]?.title || id;

  const agentCategories = agentsMeta.agentCategories.map((category) => ({
    id: category.id,
    icon: category.icon,
    title: agentCategoryTitle(category.id),
    count: agentsMeta.agents.filter((agent) => agent.category === category.id)
      .length,
  }));
  const toolCategories = agentsMeta.toolCategories.map((category) => ({
    id: category.id,
    icon: category.icon,
    title: toolCategoryTitle(category.id),
    count: agentsMeta.tools.filter((tool) => tool.category === category.id)
      .length,
  }));

  const agents = agentsMeta.agents.map((agent) => {
    const text = loc.agents.agents[agent.id] || {};
    const category = agentCategoryById.get(agent.category);
    const title = text.title || agent.name;
    const description = text.description || "";
    return {
      id: agent.id,
      name: agent.name,
      title,
      description,
      category: agent.category,
      categoryTitle: agentCategoryTitle(agent.category),
      icon: agent.icon || category?.icon || "🤖",
      keywords: agent.keywords || [],
      upstreamUrl: agent.upstreamUrl || "",
      searchText: searchText([
        agent.id,
        agent.name,
        title,
        description,
        agentCategoryTitle(agent.category),
        ...(agent.keywords || []),
      ]),
    };
  });

  const tools = agentsMeta.tools.map((tool) => {
    const text = loc.agents.tools[tool.name] || {};
    const category = toolCategoryById.get(tool.category);
    const title = text.title || tool.baseName;
    const description = text.description || "";
    const parameters = tool.parameters || [];
    return {
      name: tool.name,
      baseName: tool.baseName,
      title,
      description,
      category: tool.category,
      categoryTitle: toolCategoryTitle(tool.category),
      icon: category?.icon || "🧩",
      keywords: tool.keywords || [],
      parameters,
      searchText: searchText([
        tool.name,
        tool.baseName,
        title,
        description,
        toolCategoryTitle(tool.category),
        ...(tool.keywords || []),
        ...parameters.map((parameter) => parameter.name),
      ]),
    };
  });

  return {
    kind: "agents",
    agents,
    tools,
    agentCategories,
    toolCategories,
    counts: {
      agents: agents.length,
      tools: tools.length,
      categories: agentCategories.length + toolCategories.length,
    },
  };
}

function data(kind, locale) {
  if (kind === "models") return buildModels(locale);
  if (kind === "agents") return buildAgents(locale);
  throw new Error(`Unknown plaza page: ${kind}`);
}

module.exports = { data };
