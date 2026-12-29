/* Model / agent plaza: static filtering for agents, API-driven rendering for models. */
(function () {
  var search = document.querySelector("[data-plaza-search]");
  var empty = document.querySelector("[data-plaza-empty]");
  var loading = document.querySelector("[data-plaza-loading]");
  var errorBox = document.querySelector("[data-plaza-error]");
  var retry = document.querySelector("[data-plaza-retry]");
  var modelsSection = document.querySelector("[data-plaza-models]");
  var grid = document.querySelector("[data-plaza-grid]");
  var groups = Array.prototype.slice.call(
    document.querySelectorAll("[data-plaza-chips]"),
  );
  var state = {};
  var modelsReady = !modelsSection;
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
    if (empty) empty.hidden = !modelsReady || visible !== 0;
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

  function cloneTemplate(selector) {
    var template = document.querySelector(selector);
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

  function providerSearchText(provider) {
    if (provider.searchText) return String(provider.searchText).toLowerCase();
    return [
      provider.id,
      provider.name,
      provider.category,
      provider.categoryTitle,
      provider.baseUrl,
      provider.endpointNote,
      (provider.protocols || []).join(" "),
      provider.apiKeyEnv,
      provider.fixedModelId,
      provider.description,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
  }

  function renderProtocols(card, provider) {
    var container = field(card, "protocols");
    if (!container) return;
    container.textContent = "";
    (Array.isArray(provider.protocols) ? provider.protocols : []).forEach(
      function (protocol) {
        var fragment = cloneTemplate("[data-plaza-protocol-template]");
        if (!fragment) return;
        var chip = fragment.querySelector("span");
        if (!chip) return;
        chip.textContent = String(protocol);
        container.appendChild(fragment);
      },
    );
  }

  function renderCard(card, provider) {
    var icon = field(card, "icon");
    if (icon) {
      if (provider.iconSvg) icon.innerHTML = provider.iconSvg;
      else icon.textContent = provider.icon || "";
    }

    setText(card, "categoryTitle", provider.categoryTitle);
    setText(card, "name", provider.name);
    setText(card, "description", provider.description);

    var baseUrl = field(card, "baseUrl");
    var endpointNote = field(card, "endpointNote");
    if (provider.baseUrl) {
      if (baseUrl) {
        baseUrl.textContent = provider.baseUrl;
        baseUrl.hidden = false;
      }
      if (endpointNote) endpointNote.hidden = true;
    } else {
      if (baseUrl) baseUrl.hidden = true;
      if (endpointNote) {
        endpointNote.textContent = provider.endpointNote || "";
        endpointNote.hidden = false;
      }
    }

    var apiKeyEnv = field(card, "apiKeyEnv");
    var noApiKey = field(card, "noApiKey");
    if (provider.apiKeyEnv) {
      if (apiKeyEnv) {
        apiKeyEnv.textContent = provider.apiKeyEnv;
        apiKeyEnv.hidden = false;
      }
      if (noApiKey) noApiKey.hidden = true;
    } else {
      if (apiKeyEnv) apiKeyEnv.hidden = true;
      if (noApiKey) noApiKey.hidden = false;
    }

    var modelIdRow = field(card, "modelIdRow");
    if (modelIdRow) {
      if (provider.fixedModelId) {
        setText(card, "fixedModelId", provider.fixedModelId);
        modelIdRow.hidden = false;
      } else {
        modelIdRow.hidden = true;
      }
    }

    renderProtocols(card, provider);
  }

  function renderChips(categories, total) {
    var group = document.querySelector('[data-plaza-chips="providers"]');
    if (!group) return;

    var allCount = group.querySelector("[data-plaza-all-count]");
    if (allCount) allCount.textContent = String(total);

    group
      .querySelectorAll("[data-plaza-generated-chip]")
      .forEach(function (element) {
        element.parentNode.removeChild(element);
      });

    state.providers = "all";
    group.querySelectorAll("button[data-value]").forEach(function (button) {
      button.setAttribute(
        "aria-pressed",
        button.getAttribute("data-value") === "all" ? "true" : "false",
      );
    });

    categories.forEach(function (category) {
      var fragment = cloneTemplate("[data-plaza-chip-template]");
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

  function renderProviders(data) {
    var providers = Array.isArray(data.providers) ? data.providers : [];
    var categories = Array.isArray(data.categories) ? data.categories : [];
    var counts = data.counts || {};

    setStat(
      "providers",
      counts.providers != null ? counts.providers : providers.length,
    );
    setStat(
      "categories",
      counts.categories != null ? counts.categories : categories.length,
    );
    setStat("protocols", counts.protocols);
    setStat("local", counts.local);

    renderChips(
      categories,
      counts.providers != null ? counts.providers : providers.length,
    );

    if (!grid) return;
    grid.textContent = "";
    providers.forEach(function (provider) {
      var fragment = cloneTemplate("[data-plaza-card-template]");
      if (!fragment) return;
      var card = fragment.querySelector("article");
      if (!card) return;
      card.setAttribute("data-plaza-card", "providers");
      card.setAttribute("data-category", provider.category || "");
      card.setAttribute("data-search", providerSearchText(provider));
      renderCard(card, provider);
      grid.appendChild(fragment);
    });
  }

  function loadModels() {
    if (!modelsSection) return;

    var apiBase = modelsSection.getAttribute("data-api-url");
    var lang = modelsSection.getAttribute("data-lang") || "en";
    var current = (requestId += 1);

    if (!apiBase || typeof fetch !== "function") {
      modelsReady = false;
      setLoading(false);
      showError();
      apply();
      return;
    }

    modelsReady = false;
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
        if (!data || !Array.isArray(data.providers)) {
          throw new Error("Invalid model catalog");
        }
        renderProviders(data);
        modelsReady = true;
        setLoading(false);
        hideError();
        apply();
      })
      .catch(function () {
        if (current !== requestId) return;
        modelsReady = false;
        setLoading(false);
        showError();
        if (grid) grid.textContent = "";
        apply();
      })
      .then(finish, finish);
  }

  if (retry) retry.addEventListener("click", loadModels);

  apply();
  loadModels();
})();
