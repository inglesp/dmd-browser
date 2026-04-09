const state = {
  vmps: [],
  ingredientOptions: [],
  formRouteOptions: [],
  ingredientMap: new Map(),
  formRouteMap: new Map(),
  selected: {
    ingredient: {
      include: new Set(),
      exclude: new Set(),
    },
    formRoute: {
      include: new Set(),
      exclude: new Set(),
    },
  },
};

const ui = {
  loading: document.getElementById("loading"),
  error: document.getElementById("error"),
  filters: document.getElementById("filters"),
  resultsSummary: document.getElementById("results-summary"),
  resultsTableWrap: document.getElementById("results-table-wrap"),
  resultsBody: document.getElementById("results-body"),
  ingredient: {
    search: document.getElementById("ingredient-search"),
    picker: document.getElementById("ingredient-picker"),
    includeChips: document.getElementById("ingredient-include-chips"),
    excludeChips: document.getElementById("ingredient-exclude-chips"),
    includeLabel: document.getElementById("ingredient-include-label"),
    excludeLabel: document.getElementById("ingredient-exclude-label"),
  },
  formRoute: {
    search: document.getElementById("form-route-search"),
    picker: document.getElementById("form-route-picker"),
    includeChips: document.getElementById("formRoute-include-chips"),
    excludeChips: document.getElementById("formRoute-exclude-chips"),
    includeLabel: document.getElementById("formRoute-include-label"),
    excludeLabel: document.getElementById("formRoute-exclude-label"),
  },
};

const URL_STATE_KEYS = {
  ingredient: {
    include: "includeIngredient",
    exclude: "excludeIngredient",
  },
  formRoute: {
    include: "includeFormRoute",
    exclude: "excludeFormRoute",
  },
};

function normalizeText(value) {
  return String(value || "").toLowerCase();
}

function getAllowedIds(kind) {
  return new Set((kind === "ingredient" ? state.ingredientOptions : state.formRouteOptions).map((item) => item.id));
}

function syncUrlFromState() {
  const params = new URLSearchParams();

  for (const kind of ["ingredient", "formRoute"]) {
    for (const mode of ["include", "exclude"]) {
      const key = URL_STATE_KEYS[kind][mode];
      const values = [...state.selected[kind][mode]].sort();
      for (const value of values) {
        params.append(key, value);
      }
    }
  }

  const query = params.toString();
  const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  window.history.replaceState(null, "", nextUrl);
}

function hydrateStateFromUrl() {
  const params = new URLSearchParams(window.location.search);

  for (const kind of ["ingredient", "formRoute"]) {
    const allowedIds = getAllowedIds(kind);
    for (const mode of ["include", "exclude"]) {
      const key = URL_STATE_KEYS[kind][mode];
      const target = state.selected[kind][mode];
      target.clear();
      for (const value of params.getAll(key)) {
        if (allowedIds.has(value)) {
          target.add(value);
        }
      }
    }

    for (const value of state.selected[kind].include) {
      state.selected[kind].exclude.delete(value);
    }
  }
}

function updateViewFromState(syncUrl = true) {
  renderSelections();
  renderResults();
  if (syncUrl) {
    syncUrlFromState();
  }
}

function createOptionElement(option) {
  const el = document.createElement("option");
  el.value = option.id;
  el.textContent = option.name;
  return el;
}

function renderPicker(kind) {
  const config = ui[kind];
  const options = kind === "ingredient" ? state.ingredientOptions : state.formRouteOptions;
  const searchTerm = normalizeText(config.search.value);
  const picker = config.picker;
  picker.innerHTML = "";

  const filtered = searchTerm
    ? options.filter((option) => option.search.includes(searchTerm))
    : options;

  const fragment = document.createDocumentFragment();
  for (const option of filtered) {
    fragment.appendChild(createOptionElement(option));
  }
  picker.appendChild(fragment);
}

function removeSelection(kind, mode, id) {
  state.selected[kind][mode].delete(id);
  updateViewFromState();
}

function renderChips(kind, mode) {
  const target = mode === "include" ? ui[kind].includeChips : ui[kind].excludeChips;
  const label = mode === "include" ? ui[kind].includeLabel : ui[kind].excludeLabel;
  const row = target.parentElement;
  const map = kind === "ingredient" ? state.ingredientMap : state.formRouteMap;
  const entries = [...state.selected[kind][mode]].sort((a, b) => {
    return (map.get(a) || "").localeCompare(map.get(b) || "");
  });

  target.innerHTML = "";

  if (!entries.length) {
    row.hidden = true;
    label.hidden = true;
    return;
  }

  row.hidden = false;
  label.hidden = false;

  for (const id of entries) {
    const chip = document.createElement("span");
    chip.className = `chip ${mode === "exclude" ? "exclude" : ""}`.trim();
    chip.innerHTML = `<span>${map.get(id) || id}</span>`;

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "×";
    button.setAttribute("aria-label", `Remove ${map.get(id) || id}`);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      removeSelection(kind, mode, id);
    });

    chip.appendChild(button);
    target.appendChild(chip);
  }
}

function renderSelections() {
  renderChips("ingredient", "include");
  renderChips("ingredient", "exclude");
  renderChips("formRoute", "include");
  renderChips("formRoute", "exclude");
}

function addSelectedOptions(kind, mode) {
  const picker = ui[kind].picker;
  const chosen = [...picker.selectedOptions].map((option) => option.value);
  if (!chosen.length) {
    return;
  }

  const targetSet = state.selected[kind][mode];
  const oppositeSet = state.selected[kind][mode === "include" ? "exclude" : "include"];

  for (const id of chosen) {
    targetSet.add(id);
    oppositeSet.delete(id);
  }

  picker.selectedIndex = -1;
  updateViewFromState();
}

function namesFor(ids, map) {
  if (!ids.length) {
    return '<span class="empty">None recorded</span>';
  }
  return `<div class="tag-stack">${ids.map((id) => `<span class="tag">${map.get(String(id)) || id}</span>`).join("")}</div>`;
}

function matchesDimension(ids, kind) {
  const include = state.selected[kind].include;
  const exclude = state.selected[kind].exclude;
  const values = ids.map(String);

  if (exclude.size && values.some((id) => exclude.has(id))) {
    return false;
  }

  if (!include.size) {
    return true;
  }

  return values.some((id) => include.has(id));
}

function matchesVmp(vmp) {
  return matchesDimension(vmp.ingredient_id || [], "ingredient")
    && matchesDimension(vmp.form_route_id || [], "formRoute");
}

function hasActiveFilters() {
  return ["ingredient", "formRoute"].some((kind) => {
    return state.selected[kind].include.size || state.selected[kind].exclude.size;
  });
}

function renderResults() {
  ui.resultsBody.innerHTML = "";

  if (!hasActiveFilters()) {
    ui.resultsSummary.hidden = true;
    ui.resultsTableWrap.hidden = true;
    return;
  }

  const matches = state.vmps
    .filter(matchesVmp)
    .sort((a, b) => a.name.localeCompare(b.name));
  ui.resultsSummary.hidden = false;
  ui.resultsTableWrap.hidden = false;
  ui.resultsSummary.textContent = `${matches.length.toLocaleString()} match${matches.length === 1 ? "" : "es"}`;

  if (!matches.length) {
    const row = document.createElement("tr");
    row.innerHTML = '<td colspan="3" class="empty">No VMPs match the current filters.</td>';
    ui.resultsBody.appendChild(row);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const vmp of matches) {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${vmp.name}</td>
      <td>${namesFor(vmp.ingredient_id || [], state.ingredientMap)}</td>
      <td>${namesFor(vmp.form_route_id || [], state.formRouteMap)}</td>
    `;
    fragment.appendChild(row);
  }
  ui.resultsBody.appendChild(fragment);
}

function wireEvents() {
  ui.ingredient.search.addEventListener("input", () => renderPicker("ingredient"));
  ui.formRoute.search.addEventListener("input", () => renderPicker("formRoute"));

  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      addSelectedOptions(button.dataset.kind, button.dataset.action);
    });
  });

  window.addEventListener("popstate", () => {
    hydrateStateFromUrl();
    updateViewFromState(false);
  });
}

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

async function init() {
  try {
    const [vmps, ingredients, formRoutes] = await Promise.all([
      loadJson("./vmp.json"),
      loadJson("./ingredient.json"),
      loadJson("./form_route.json"),
    ]);

    state.vmps = vmps;
    state.ingredientOptions = ingredients
      .map((item) => ({ id: String(item.id), name: item.name, search: normalizeText(item.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    state.formRouteOptions = formRoutes
      .map((item) => ({ id: String(item.id), name: item.name, search: normalizeText(item.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));

    state.ingredientMap = new Map(state.ingredientOptions.map((item) => [item.id, item.name]));
    state.formRouteMap = new Map(state.formRouteOptions.map((item) => [item.id, item.name]));

    hydrateStateFromUrl();
    renderPicker("ingredient");
    renderPicker("formRoute");
    updateViewFromState();

    ui.loading.hidden = true;
    ui.filters.hidden = false;
  } catch (error) {
    ui.loading.hidden = true;
    ui.error.style.display = "block";
    ui.error.textContent = `${error.message}. Serve this directory over HTTP, for example with "python -m http.server".`;
    console.error(error);
  }
}

wireEvents();
init();
