// Agent plaza data. The agent catalog is still rendered statically from the
// metadata below plus the per-locale copy in data/locales/<locale>.json; the
// model market fetches its provider catalog from the Worker API instead.
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "data");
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

function buildAgents(locale) {
  const loc = localeData(locale);
  const agentCategoryById = new Map(
    agentsMeta.agentCategories.map((category) => [category.id, category]),
  );
  const toolCategoryById = new Map(
    agentsMeta.toolCategories.map((category) => [category.id, category]),
  );
  const agentCategoryTitle = (id) =>
    loc.agents.agentCategories[id]?.title || id;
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
  if (kind === "agents") return buildAgents(locale);
  throw new Error(`Unknown plaza page: ${kind}`);
}

module.exports = { data };
