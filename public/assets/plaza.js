/* Model / agent plaza search and category filtering. */
(function () {
  var search = document.querySelector("[data-plaza-search]");
  var empty = document.querySelector("[data-plaza-empty]");
  var groups = Array.prototype.slice.call(
    document.querySelectorAll("[data-plaza-chips]"),
  );
  var state = {};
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
    if (empty) empty.hidden = visible !== 0;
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
  apply();
})();
