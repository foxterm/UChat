/* Model / agent plaza: static filtering for models, API-driven rendering for agents. */
(function () {
  var search = document.querySelector("[data-plaza-search]");
  var empty = document.querySelector("[data-plaza-empty]");
  var loading = document.querySelector("[data-plaza-loading]");
  var errorBox = document.querySelector("[data-plaza-error]");
  var retry = document.querySelector("[data-plaza-retry]");
  var apiSection = document.querySelector("[data-plaza-api]");
  var groups = Array.prototype.slice.call(
    document.querySelectorAll("[data-plaza-chips]"),
  );
  var state = {};
  var dataReady = !apiSection;
  var requestId = 0;

  groups.forEach(function (group) {
    state[group.getAttribute("data-plaza-chips")] = "all";
  });

  function apply() {
    var query = search ? search.value.trim().toLowerCase() : "";
    var visible = 0;
    document.querySelectorAll("[data-plaza-card]").forEach(function (card) {
      var group = card.getAttribute("data-plaza-card") || "";
      var category = card.getAttribute("data-category") || "";
      var text = card.getAttribute("data-search") || "";
      var active = state[group] || "all";
      var show =
        (!query || text.indexOf(query) !== -1) &&
        (active === "all" || category === active);
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (empty) empty.hidden = !dataReady || visible !== 0;
  }

  groups.forEach(function (group) {
    var name = group.getAttribute("data-plaza-chips");
    group.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-value]");
      if (!button || !group.contains(button)) return;
      state[name] = button.getAttribute("data-value");
      group.querySelectorAll("button[data-value]").forEach(function (item) {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      apply();
    });
  });

  if (search) search.addEventListener("input", apply);

  function cloneTemplate(selector, root) {
    var template = (root || document).querySelector(selector);
    if (!template || !template.content) return null;
    return template.content.cloneNode(true);
  }

  function field(root, name) {
    return root.querySelector('[data-field="' + name + '"]');
  }

  function setText(root, name, value) {
    var element = field(root, name);
    if (element) element.textContent = value == null ? "" : String(value);
  }

  function setStat(name, value) {
    var element = document.querySelector('[data-plaza-stat="' + name + '"]');
    if (element) element.textContent = value == null ? "–" : String(value);
  }

  function setLoading(visible) {
    if (loading) loading.hidden = !visible;
  }

  function showError() {
    if (errorBox) errorBox.hidden = false;
  }

  function hideError() {
    if (errorBox) errorBox.hidden = true;
  }

  function fallbackSearchText(item) {
    return [
      item.id,
      item.name,
      item.baseName,
      item.title,
      item.description,
      item.category,
      item.categoryTitle,
      item.upstreamUrl,
      (item.keywords || []).join(" "),
      (item.parameters || [])
        .map(function (parameter) {
          return parameter.name;
        })
        .join(" "),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
  }

  function renderAgentCard(card, agent) {
    setText(card, "icon", agent.icon);
    setText(card, "categoryTitle", agent.categoryTitle);
    setText(card, "title", agent.title);
    setText(card, "description", agent.description);
    setText(card, "id", agent.id);

    var upstream = field(card, "upstream");
    if (upstream) {
      if (agent.upstreamUrl) {
        upstream.href = agent.upstreamUrl;
        upstream.hidden = false;
      } else {
        upstream.hidden = true;
      }
    }
  }

  function renderToolCard(card, tool) {
    setText(card, "icon", tool.icon);
    setText(card, "categoryTitle", tool.categoryTitle);
    setText(card, "title", tool.title);
    setText(card, "description", tool.description);
    setText(card, "name", tool.name);

    var parameters = Array.isArray(tool.parameters) ? tool.parameters : [];
    var noParams = field(card, "noParams");
    if (noParams) noParams.hidden = parameters.length !== 0;

    var container = field(card, "params");
    if (!container) return;
    container.textContent = "";
    parameters.forEach(function (parameter) {
      var fragment = cloneTemplate("[data-plaza-param-template]");
      if (!fragment) return;
      var chip = fragment.querySelector("code");
      if (!chip) return;
      setText(chip, "name", parameter.name);
      var required = field(chip, "required");
      if (required) required.hidden = !parameter.required;
      container.appendChild(fragment);
    });
  }

  function renderGrid(groupName, items, template, renderCard) {
    var grid = document.querySelector('[data-plaza-grid="' + groupName + '"]');
    if (!grid) return;
    grid.textContent = "";
    items.forEach(function (item) {
      var fragment = cloneTemplate(template);
      if (!fragment) return;
      var card = fragment.querySelector("article");
      if (!card) return;
      card.setAttribute("data-plaza-card", groupName);
      card.setAttribute("data-category", item.category || "");
      card.setAttribute(
        "data-search",
        item.searchText || fallbackSearchText(item),
      );
      renderCard(card, item);
      grid.appendChild(fragment);
    });
  }

  function renderCategoryChips(groupName, categories, total) {
    var group = document.querySelector(
      '[data-plaza-chips="' + groupName + '"]',
    );
    if (!group) return;

    var allCount = group.querySelector("[data-plaza-all-count]");
    if (allCount) allCount.textContent = String(total);

    group
      .querySelectorAll("[data-plaza-generated-chip]")
      .forEach(function (element) {
        element.parentNode.removeChild(element);
      });

    state[groupName] = "all";
    group.querySelectorAll("button[data-value]").forEach(function (button) {
      button.setAttribute(
        "aria-pressed",
        button.getAttribute("data-value") === "all" ? "true" : "false",
      );
    });

    categories.forEach(function (category) {
      var fragment = cloneTemplate("[data-plaza-chip-template]", group);
      if (!fragment) return;
      var button = fragment.querySelector("button");
      if (!button) return;
      button.setAttribute("data-plaza-generated-chip", "");
      button.setAttribute("data-value", category.id || "");
      setText(button, "icon", category.icon);
      setText(button, "title", category.title || category.id);
      setText(button, "count", category.count);
      group.appendChild(fragment);
    });
  }

  function clearGrids() {
    document.querySelectorAll("[data-plaza-grid]").forEach(function (grid) {
      grid.textContent = "";
    });
  }

  function renderAgents(data) {
    var agents = Array.isArray(data.agents) ? data.agents : [];
    var tools = Array.isArray(data.tools) ? data.tools : [];
    var agentCategories = Array.isArray(data.agentCategories)
      ? data.agentCategories
      : [];
    var toolCategories = Array.isArray(data.toolCategories)
      ? data.toolCategories
      : [];
    var counts = data.counts || {};

    setStat("agents", counts.agents != null ? counts.agents : agents.length);
    setStat("tools", counts.tools != null ? counts.tools : tools.length);
    setStat(
      "categories",
      counts.categories != null
        ? counts.categories
        : agentCategories.length + toolCategories.length,
    );

    renderCategoryChips(
      "agents",
      agentCategories,
      counts.agents != null ? counts.agents : agents.length,
    );
    renderCategoryChips(
      "tools",
      toolCategories,
      counts.tools != null ? counts.tools : tools.length,
    );

    renderGrid(
      "agents",
      agents,
      "[data-plaza-card-template='agents']",
      renderAgentCard,
    );
    renderGrid(
      "tools",
      tools,
      "[data-plaza-card-template='tools']",
      renderToolCard,
    );
  }

  function loadAgents() {
    if (!apiSection) return;

    var apiBase = apiSection.getAttribute("data-api-url");
    var lang = apiSection.getAttribute("data-lang") || "en";
    var current = (requestId += 1);

    if (!apiBase || typeof fetch !== "function") {
      dataReady = false;
      setLoading(false);
      showError();
      apply();
      return;
    }

    dataReady = false;
    setLoading(true);
    hideError();
    if (empty) empty.hidden = true;

    var url =
      apiBase +
      (apiBase.indexOf("?") === -1 ? "?" : "&") +
      "lang=" +
      encodeURIComponent(lang);
    var controller =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, 15000)
      : null;

    function finish() {
      if (timer) clearTimeout(timer);
    }

    fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller ? controller.signal : undefined,
    })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        if (current !== requestId) return;
        if (
          !data ||
          !Array.isArray(data.agents) ||
          !Array.isArray(data.tools)
        ) {
          throw new Error("Invalid agent catalog");
        }
        renderAgents(data);
        dataReady = true;
        setLoading(false);
        hideError();
        apply();
      })
      .catch(function () {
        if (current !== requestId) return;
        dataReady = false;
        setLoading(false);
        showError();
        clearGrids();
        apply();
      })
      .then(finish, finish);
  }

  if (retry) retry.addEventListener("click", loadAgents);

  apply();
  loadAgents();
})();
