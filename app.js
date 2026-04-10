const state = {
  vmps: [],
  vmpRecords: [],
  ampsByVmpId: new Map(),
  medicationsById: new Map(),
  ingredientOptions: [],
  formRouteOptions: [],
  ingredientMap: new Map(),
  formRouteMap: new Map(),
  display: {
    showOnlyMatching: true,
  },
  activeFilterWidget: "ingredient:include",
  activeFilters: {
    "ingredient:include": true,
    "ingredient:exclude": false,
    "formRoute:include": false,
    "formRoute:exclude": false,
  },
  derived: {
    availableIngredientExcludeOptions: [],
    availableFormRouteOptions: [],
  },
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
  resultsTreeWrap: document.getElementById("results-tree-wrap"),
  resultsTree: document.getElementById("results-tree"),
  resultsTableHead: document.getElementById("results-table-head"),
  formRouteColumnHeader: document.getElementById("form-route-column-header"),
  showOnlyMatchingToggle: document.getElementById("show-only-matching-toggle"),
  addFilterSelect: document.getElementById("add-filter-select"),
  modalBackdrop: document.getElementById("modal-backdrop"),
  detailsModal: document.getElementById("details-modal"),
  detailsModalClose: document.getElementById("details-modal-close"),
  detailsModalTitle: document.getElementById("details-modal-title"),
  detailsModalMeta: document.getElementById("details-modal-meta"),
  detailsModalIngredients: document.getElementById("details-modal-ingredients"),
  detailsModalFormRoutes: document.getElementById("details-modal-form-routes"),
  detailsModalAmps: document.getElementById("details-modal-amps"),
  ingredient: {
    includeSearch: document.getElementById("ingredient-include-search"),
    includePicker: document.getElementById("ingredient-include-picker"),
    excludeSearch: document.getElementById("ingredient-exclude-search"),
    excludePicker: document.getElementById("ingredient-exclude-picker"),
    includeGroup: document.getElementById("filter-ingredient-include"),
    excludeGroup: document.getElementById("filter-ingredient-exclude"),
    includeSummary: document.getElementById("summary-ingredient-include"),
    excludeSummary: document.getElementById("summary-ingredient-exclude"),
  },
  formRoute: {
    includeSearch: document.getElementById("form-route-include-search"),
    includePicker: document.getElementById("form-route-include-picker"),
    excludeSearch: document.getElementById("form-route-exclude-search"),
    excludePicker: document.getElementById("form-route-exclude-picker"),
    includeGroup: document.getElementById("filter-formRoute-include"),
    excludeGroup: document.getElementById("filter-formRoute-exclude"),
    includeSummary: document.getElementById("summary-formRoute-include"),
    excludeSummary: document.getElementById("summary-formRoute-exclude"),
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

const DISPLAY_STATE_KEYS = {
  showOnlyMatching: "showOnlyMatching",
};

function normalizeText(value) {
  return String(value || "").toLowerCase();
}

function filterKey(kind, mode) {
  return `${kind}:${mode}`;
}

function isFilterActive(kind, mode) {
  return state.activeFilters[filterKey(kind, mode)];
}

function getVisibleFilterKeys() {
  return [
    "ingredient:include",
    "ingredient:exclude",
    "formRoute:include",
    "formRoute:exclude",
  ].filter((key) => state.activeFilters[key]);
}

function getAllowedIds(kind) {
  return new Set((kind === "ingredient" ? state.ingredientOptions : state.formRouteOptions).map((item) => item.id));
}

function syncUrlFromState(historyMode = "push") {
  const params = new URLSearchParams();

  for (const kind of ["ingredient", "formRoute"]) {
    for (const mode of ["include", "exclude"]) {
      if (!isFilterActive(kind, mode)) {
        continue;
      }
      const key = URL_STATE_KEYS[kind][mode];
      const values = [...state.selected[kind][mode]].sort();
      for (const value of values) {
        params.append(key, value);
      }
    }
  }

  if (state.display.showOnlyMatching) {
    params.set(DISPLAY_STATE_KEYS.showOnlyMatching, "1");
  }

  const query = params.toString();
  const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (nextUrl === currentUrl) {
    return;
  }

  if (historyMode === "replace") {
    window.history.replaceState(null, "", nextUrl);
  } else {
    window.history.pushState(null, "", nextUrl);
  }
}

function hydrateStateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.has(DISPLAY_STATE_KEYS.showOnlyMatching)) {
    state.display.showOnlyMatching = params.get(DISPLAY_STATE_KEYS.showOnlyMatching) !== "0";
  }

  for (const kind of ["ingredient", "formRoute"]) {
    const allowedIds = getAllowedIds(kind);
    for (const mode of ["include", "exclude"]) {
      const key = URL_STATE_KEYS[kind][mode];
      const target = state.selected[kind][mode];
      target.clear();
      for (const value of params.getAll(key)) {
        if (allowedIds.has(value)) {
          target.add(value);
          state.activeFilters[filterKey(kind, mode)] = true;
        }
      }
    }

    for (const value of state.selected[kind].include) {
      state.selected[kind].exclude.delete(value);
    }
  }

  if (params.toString()) {
    state.activeFilterWidget = "";
  }
}

function updateDerivedState() {
  state.derived.availableIngredientExcludeOptions = getAvailableIngredientExcludeOptions();
  state.derived.availableFormRouteOptions = getAvailableFormRouteOptions();
}

function renderActiveFilters() {
  for (const kind of ["ingredient", "formRoute"]) {
    for (const mode of ["include", "exclude"]) {
      const visible = isFilterActive(kind, mode);
      const group = ui[kind][`${mode}Group`];
      group.hidden = !visible;
      group.open = visible && state.activeFilterWidget === filterKey(kind, mode);
      group.dataset.active = String(group.open);
      ui[kind][`${mode}Summary`].textContent = group.open ? "" : getFilterSummary(kind, mode);
    }
  }

  const options = [
    { value: "ingredient:exclude", label: "Ingredients (excluded)" },
    { value: "formRoute:include", label: "Form/routes" },
    { value: "formRoute:exclude", label: "Form/routes (excluded)" },
  ].filter((option) => !state.activeFilters[option.value]);

  ui.addFilterSelect.innerHTML = '<option value="">Choose a filter…</option>';
  for (const option of options) {
    const el = document.createElement("option");
    el.value = option.value;
    el.textContent = option.label;
    ui.addFilterSelect.appendChild(el);
  }

  ui.addFilterSelect.disabled = options.length === 0;
}

function getFilterSummary(kind, mode) {
  const map = kind === "ingredient" ? state.ingredientMap : state.formRouteMap;
  const values = [...state.selected[kind][mode]]
    .map((id) => map.get(id) || id)
    .sort((a, b) => a.localeCompare(b));

  return values.length ? values.join(", ") : "No selections";
}

function activateFilter(kind, mode) {
  if (!isFilterActive(kind, mode)) {
    return;
  }

  state.activeFilterWidget = filterKey(kind, mode);
  renderActiveFilters();
}

function toggleFilterWidget(kind, mode) {
  const key = filterKey(kind, mode);
  if (!isFilterActive(kind, mode)) {
    return;
  }

  state.activeFilterWidget = state.activeFilterWidget === key ? "" : key;
  renderActiveFilters();
}

function updateViewFromState(syncUrl = true, changedKind = null, historyMode = "push") {
  renderActiveFilters();

  if (!changedKind || changedKind === "ingredient") {
    updateDerivedState();
    renderPicker("ingredient", "include");
    renderPicker("ingredient", "exclude");
    renderPicker("formRoute", "include");
    renderPicker("formRoute", "exclude");
  } else if (changedKind === "formRoute") {
    renderPicker("formRoute", "include");
    renderPicker("formRoute", "exclude");
  } else {
    renderPicker("ingredient", "include");
    renderPicker("ingredient", "exclude");
    renderPicker("formRoute", "include");
    renderPicker("formRoute", "exclude");
  }

  renderResults();

  if (syncUrl) {
    syncUrlFromState(historyMode);
  }
}

function createOptionElement(option) {
  const el = document.createElement("option");
  el.value = option.id;
  el.textContent = option.name;
  return el;
}

function renderPicker(kind, mode) {
  const config = ui[kind];
  let options;
  if (kind === "ingredient" && mode === "exclude") {
    options = state.derived.availableIngredientExcludeOptions;
  } else if (kind === "ingredient") {
    options = state.ingredientOptions;
  } else {
    options = state.derived.availableFormRouteOptions;
  }
  const searchTerm = normalizeText(config[`${mode}Search`].value);
  const picker = config[`${mode}Picker`];
  picker.innerHTML = "";
  picker.disabled = !isFilterActive(kind, mode);

  if (!isFilterActive(kind, mode)) {
    return;
  }

  const filtered = searchTerm
    ? options.filter((option) => option.search.includes(searchTerm))
    : options;

  const fragment = document.createDocumentFragment();
  for (const option of filtered) {
    const el = createOptionElement(option);
    el.selected = state.selected[kind][mode].has(option.id);
    fragment.appendChild(el);
  }
  picker.appendChild(fragment);
}

function getAvailableIngredientExcludeOptions() {
  const availableIds = new Set(state.selected.ingredient.exclude);

  for (const record of state.vmpRecords) {
    if (!matchesIncludeDimension(record.ingredient_id || [], "ingredient")) {
      continue;
    }

    if (!matchesIncludeDimension(record.form_route_id || [], "formRoute")) {
      continue;
    }

    for (const id of record.ingredient_id || []) {
      const key = String(id);
      if (!state.selected.ingredient.include.has(key)) {
        availableIds.add(key);
      }
    }
  }

  return state.ingredientOptions.filter((option) => availableIds.has(option.id));
}

function getAvailableFormRouteOptions() {
  const availableIds = new Set();

  for (const record of state.vmpRecords) {
    if (!matchesIncludeDimension(record.ingredient_id || [], "ingredient")) {
      continue;
    }

    for (const id of record.form_route_id || []) {
      availableIds.add(String(id));
    }
  }

  return state.formRouteOptions.filter((option) => availableIds.has(option.id));
}

function removeSelection(kind, mode, id) {
  state.selected[kind][mode].delete(id);
  updateViewFromState(true, kind);
}

function clearFilter(kind, mode) {
  state.selected[kind][mode].clear();
  ui[kind][`${mode}Search`].value = "";
}

function addFilter(kind, mode) {
  state.activeFilters[filterKey(kind, mode)] = true;
  state.activeFilterWidget = filterKey(kind, mode);
  updateViewFromState(true, kind);
}

function removeFilter(kind, mode) {
  if (kind === "ingredient" && mode === "include") {
    return;
  }

  state.activeFilters[filterKey(kind, mode)] = false;
  clearFilter(kind, mode);
  if (state.activeFilterWidget === filterKey(kind, mode)) {
    state.activeFilterWidget = getVisibleFilterKeys()[0] || "ingredient:include";
  }
  updateViewFromState(true, kind);
}

function applySelection(kind, mode, id) {
  if (!id) {
    return;
  }

  const targetSet = state.selected[kind][mode];
  const oppositeSet = state.selected[kind][mode === "include" ? "exclude" : "include"];
  targetSet.add(id);
  oppositeSet.delete(id);
  updateViewFromState(true, kind);
}

function toggleSelection(kind, mode, id) {
  if (!id) {
    return;
  }

  if (state.selected[kind][mode].has(id)) {
    removeSelection(kind, mode, id);
    return;
  }

  applySelection(kind, mode, id);
}

function namesFor(ids, map) {
  if (!ids.length) {
    return '<span class="empty">None recorded</span>';
  }
  return `<span>${ids.map((id) => map.get(String(id)) || id).join(", ")}</span>`;
}

function blankIfEmpty(ids, map) {
  if (!ids.length) {
    return "";
  }
  return `<span>${ids.map((id) => map.get(String(id)) || id).join(", ")}</span>`;
}

function ingredientNameFor(id) {
  return state.ingredientMap.get(String(id)) || id;
}

function formRouteMarkupFor(record) {
  return blankIfEmpty(record.form_route_id || [], state.formRouteMap);
}

function ingredientMarkupFor(record) {
  return namesFor(record.ingredient_id || [], state.ingredientMap);
}

function shouldShowFormRoutes() {
  return true;
}

function ingredientGroupFor(record) {
  const parentVmp = state.medicationsById.get(String(record.vmp_id || record.id));
  const ingredientIds = record.ingredient_id && record.ingredient_id.length
    ? record.ingredient_id
    : parentVmp && parentVmp.ingredient_id && parentVmp.ingredient_id.length
      ? parentVmp.ingredient_id
      : [];

  if (!ingredientIds.length) {
    return {
      key: "__none__",
      name: "No ingredient recorded",
      ids: [],
    };
  }

  const ids = [...ingredientIds].map(String).sort((a, b) => ingredientNameFor(a).localeCompare(ingredientNameFor(b)));
  return {
    key: ids.join("|"),
    name: ids.map((id) => ingredientNameFor(id)).join(" + "),
    ids,
  };
}

function matchesIncludeDimension(ids, kind) {
  const include = isFilterActive(kind, "include") ? state.selected[kind].include : new Set();
  const values = ids.map(String);

  if (!include.size) {
    return true;
  }

  return values.some((id) => include.has(id));
}

function isExcludedByDimension(ids, kind) {
  const exclude = isFilterActive(kind, "exclude") ? state.selected[kind].exclude : new Set();
  const values = ids.map(String);
  return exclude.size > 0 && values.some((id) => exclude.has(id));
}

function matchesVmp(vmp) {
  return matchesIncludeDimension(vmp.ingredient_id || [], "ingredient");
}

function hasActiveFilters() {
  return ["ingredient", "formRoute"].some((kind) => {
    return (isFilterActive(kind, "include") && state.selected[kind].include.size)
      || (isFilterActive(kind, "exclude") && state.selected[kind].exclude.size);
  });
}

function buildResultTree(matches) {
  const ingredientGroups = new Map();

  for (const record of matches) {
    const ingredientGroup = ingredientGroupFor(record);
    let group = ingredientGroups.get(ingredientGroup.key);
      if (!group) {
        group = {
          id: ingredientGroup.key,
          name: ingredientGroup.name,
          ingredientIds: ingredientGroup.ids,
          vmps: new Map(),
        };
        ingredientGroups.set(ingredientGroup.key, group);
      }

    const vmpId = String(record.id);
    let vmpGroup = group.vmps.get(vmpId);
      if (!vmpGroup) {
        vmpGroup = {
          vmp: record,
          amps: state.ampsByVmpId.get(vmpId) || [],
          ingredientExcluded: isExcludedByDimension(record.ingredient_id || [], "ingredient"),
          formRouteExcluded: isExcludedByDimension(record.form_route_id || [], "formRoute"),
          formRouteIncluded: matchesIncludeDimension(record.form_route_id || [], "formRoute"),
        };
        group.vmps.set(vmpId, vmpGroup);
      }
  }

  return [...ingredientGroups.values()]
    .map((group) => ({
      ...group,
      vmps: [...group.vmps.values()]
        .map((vmpGroup) => ({
          ...vmpGroup,
          amps: [...vmpGroup.amps].sort((a, b) => a.name.localeCompare(b.name)),
        }))
        .sort((a, b) => a.vmp.name.localeCompare(b.vmp.name)),
      allFormRouteUnmatched: isFilterActive("formRoute", "include")
        && [...group.vmps.values()].every((vmpGroup) => !vmpGroup.formRouteIncluded),
  }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function createAmpItem(amp) {
  const item = document.createElement("li");
  item.className = "tree-leaf";
  item.innerHTML = `
    <div class="tree-leaf-name">${amp.name}</div>
  `;
  return item;
}

function openVmpModal(vmpGroup) {
  ui.detailsModalTitle.textContent = vmpGroup.vmp.name;

  const metaBits = [];
  if (vmpGroup.vmp.bnf_code) {
    metaBits.push(`BNF: ${vmpGroup.vmp.bnf_code}`);
  }
  metaBits.push(`${vmpGroup.amps.length.toLocaleString()} AMP${vmpGroup.amps.length === 1 ? "" : "s"}`);
  ui.detailsModalMeta.textContent = metaBits.join(" • ");

  ui.detailsModalIngredients.innerHTML = ingredientMarkupFor(vmpGroup.vmp);
  ui.detailsModalFormRoutes.innerHTML = formRouteMarkupFor(vmpGroup.vmp);
  ui.detailsModalAmps.innerHTML = "";

  if (!vmpGroup.amps.length) {
    const item = document.createElement("li");
    item.className = "empty";
    item.textContent = "No AMPs.";
    ui.detailsModalAmps.appendChild(item);
  } else {
    for (const amp of vmpGroup.amps) {
      const item = document.createElement("li");
      item.textContent = amp.name;
      ui.detailsModalAmps.appendChild(item);
    }
  }

  ui.modalBackdrop.hidden = false;
  ui.detailsModal.hidden = false;
  ui.detailsModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  ui.detailsModalClose.focus();
}

function closeVmpModal() {
  ui.modalBackdrop.hidden = true;
  ui.detailsModal.hidden = true;
  ui.detailsModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}

function createVmpRow(vmpGroup) {
  const row = document.createElement("tr");
  row.className = "result-row";
  if (vmpGroup.ingredientExcluded || vmpGroup.formRouteExcluded) {
    row.classList.add("is-excluded");
  }
  if (isFilterActive("formRoute", "include") && !vmpGroup.formRouteIncluded) {
    row.classList.add("is-unmatched");
  }

  const nameCell = document.createElement("td");
  nameCell.className = "result-name-cell";

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "result-row-button";
  trigger.textContent = vmpGroup.vmp.name;
  trigger.addEventListener("click", () => openVmpModal(vmpGroup));
  nameCell.appendChild(trigger);
  row.appendChild(nameCell);

  if (shouldShowFormRoutes()) {
    const formRouteCell = document.createElement("td");
    formRouteCell.className = "result-form-route-cell";
    formRouteCell.innerHTML = formRouteMarkupFor(vmpGroup.vmp);
    row.appendChild(formRouteCell);
  }

  return row;
}

function createIngredientRow(group) {
  const row = document.createElement("tr");
  row.className = "ingredient-row";
  if (isExcludedByDimension(group.ingredientIds || [], "ingredient")) {
    row.classList.add("is-excluded");
  } else if (group.allFormRouteUnmatched) {
    row.classList.add("is-unmatched");
  }

  const cell = document.createElement("td");
  cell.colSpan = shouldShowFormRoutes() ? 2 : 1;
  cell.className = "ingredient-row-cell";
  cell.textContent = group.name;
  row.appendChild(cell);

  return row;
}

function isMatchingVmpGroup(vmpGroup) {
  return !vmpGroup.ingredientExcluded
    && !vmpGroup.formRouteExcluded
    && (!isFilterActive("formRoute", "include") || vmpGroup.formRouteIncluded);
}

function isMatchingIngredientGroup(group) {
  return group.vmps.some(isMatchingVmpGroup);
}

function renderResults() {
  ui.resultsTree.innerHTML = "";
  ui.formRouteColumnHeader.hidden = false;
  ui.resultsTableHead.hidden = false;

  if (!hasActiveFilters()) {
    ui.resultsSummary.hidden = true;
    ui.resultsTreeWrap.hidden = true;
    return;
  }

  const matches = state.vmpRecords
    .filter(matchesVmp)
    .sort((a, b) => a.name.localeCompare(b.name));
  ui.resultsSummary.hidden = false;
  ui.resultsTreeWrap.hidden = false;

  if (!matches.length) {
    ui.resultsSummary.textContent = "0 matches";
    const row = document.createElement("tr");
      row.innerHTML = '<td colspan="2" class="empty py-3">No medications match the current filters.</td>';
      ui.resultsTree.appendChild(row);
      return;
  }

  const tree = buildResultTree(matches);
  const matchingGroups = tree.filter(isMatchingIngredientGroup);
  const vmpCount = matchingGroups.reduce((total, group) => {
    return total + group.vmps.filter(isMatchingVmpGroup).length;
  }, 0);
  const ampCount = matchingGroups.reduce((total, group) => {
    return total + group.vmps.reduce((groupTotal, vmpGroup) => {
      return groupTotal + (isMatchingVmpGroup(vmpGroup) ? vmpGroup.amps.length : 0);
    }, 0);
  }, 0);
  ui.resultsSummary.textContent = `${matchingGroups.length.toLocaleString()} ingredient group${matchingGroups.length === 1 ? "" : "s"} • ${vmpCount.toLocaleString()} VMP${vmpCount === 1 ? "" : "s"} • ${ampCount.toLocaleString()} AMP${ampCount === 1 ? "" : "s"}`;

  const fragment = document.createDocumentFragment();
  for (const group of tree) {
    if (state.display.showOnlyMatching && !isMatchingIngredientGroup(group)) {
      continue;
    }

    fragment.appendChild(createIngredientRow(group));
    for (const vmpGroup of group.vmps) {
      if (state.display.showOnlyMatching && !isMatchingVmpGroup(vmpGroup)) {
        continue;
      }
      fragment.appendChild(createVmpRow(vmpGroup));
    }
  }

  ui.resultsTree.appendChild(fragment);
}

function wireEvents() {
  for (const kind of ["ingredient", "formRoute"]) {
    for (const mode of ["include", "exclude"]) {
      ui[kind][`${mode}Group`].querySelector(".filter-header").addEventListener("click", (event) => {
        event.preventDefault();
      });

      ui[kind][`${mode}Group`].querySelector(".filter-heading-row").addEventListener("click", (event) => {
        if (event.target.closest(".filter-remove")) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        toggleFilterWidget(kind, mode);
      });

      ui[kind][`${mode}Search`].addEventListener("input", () => renderPicker(kind, mode));
      ui[kind][`${mode}Picker`].addEventListener("mousedown", (event) => {
        const option = event.target.closest("option");
        if (!option) {
          return;
        }

        event.preventDefault();
        toggleSelection(kind, mode, option.value);
      });
      ui[kind][`${mode}Picker`].addEventListener("change", (event) => {
        toggleSelection(kind, mode, event.target.value);
      });
    }
  }

  ui.showOnlyMatchingToggle.addEventListener("change", () => {
    state.display.showOnlyMatching = ui.showOnlyMatchingToggle.checked;
    renderResults();
    syncUrlFromState();
  });

  ui.addFilterSelect.addEventListener("change", (event) => {
    const value = event.target.value;
    if (!value) {
      return;
    }

    const [kind, mode] = value.split(":");
    addFilter(kind, mode);
    ui.addFilterSelect.value = "";
  });

  document.querySelectorAll("[data-remove-filter]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const [kind, mode] = button.dataset.removeFilter.split(":");
      removeFilter(kind, mode);
    });
  });

  window.addEventListener("popstate", () => {
    hydrateStateFromUrl();
    updateViewFromState(false);
  });

  ui.detailsModalClose.addEventListener("click", closeVmpModal);
  ui.modalBackdrop.addEventListener("click", closeVmpModal);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !ui.detailsModal.hidden) {
      closeVmpModal();
    }
  });
}

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

function normalizeMedicationRecords(payload) {
  if (!Array.isArray(payload)) {
    throw new Error("Unexpected medication.json format");
  }

  return payload.map((item) => ({
    ...item,
    ingredient_id: item.ingredient_id || item.ingredient_ids || [],
    form_route_id: item.form_route_id || item.form_route_ids || [],
  }));
}

async function init() {
  try {
    const [medications, ingredients, formRoutes] = await Promise.all([
      loadJson("./medication.json"),
      loadJson("./ingredient.json"),
      loadJson("./form_route.json"),
    ]);

    state.vmps = normalizeMedicationRecords(medications);
    state.medicationsById = new Map(state.vmps.map((item) => [String(item.id), item]));
    state.vmpRecords = state.vmps.filter((item) => !item.is_amp);
    state.ampsByVmpId = state.vmps.reduce((acc, item) => {
      if (item.is_amp) {
        const key = String(item.vmp_id);
        const amps = acc.get(key) || [];
        amps.push(item);
        acc.set(key, amps);
      }
      return acc;
    }, new Map());
    state.ingredientOptions = ingredients
      .map((item) => ({ id: String(item.id), name: item.name, search: normalizeText(item.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    state.formRouteOptions = formRoutes
      .map((item) => ({ id: String(item.id), name: item.name, search: normalizeText(item.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));

    state.ingredientMap = new Map(state.ingredientOptions.map((item) => [item.id, item.name]));
    state.formRouteMap = new Map(state.formRouteOptions.map((item) => [item.id, item.name]));
    ui.showOnlyMatchingToggle.checked = state.display.showOnlyMatching;

    hydrateStateFromUrl();
    updateDerivedState();
    if (state.activeFilterWidget && !state.activeFilters[state.activeFilterWidget]) {
      state.activeFilterWidget = getVisibleFilterKeys()[0] || "";
    }
    updateViewFromState(true, null, "replace");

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
