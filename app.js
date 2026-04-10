const FILTER_KINDS = ["ingredient", "vtm", "formRoute"];
const FILTER_MODES = ["include", "exclude"];
const FILTER_KEYS_IN_ORDER = [
  "ingredient:include",
  "ingredient:exclude",
  "vtm:include",
  "vtm:exclude",
  "formRoute:include",
  "formRoute:exclude",
];

const state = {
  vmps: [],
  vmpRecords: [],
  ampsByVmpId: new Map(),
  medicationsById: new Map(),
  ingredientOptions: [],
  vtmOptions: [],
  formRouteOptions: [],
  bnfMap: new Map(),
  ingredientMap: new Map(),
  vtmMap: new Map(),
  formRouteMap: new Map(),
  display: {
    resultsTab: "vmps",
    showOnlyMatching: true,
  },
  activeFilterWidget: "ingredient:include",
  activeFilters: {
    "ingredient:include": true,
    "ingredient:exclude": false,
    "vtm:include": false,
    "vtm:exclude": false,
    "formRoute:include": false,
    "formRoute:exclude": false,
  },
  derived: {
    availableIngredientExcludeOptions: [],
    availableVtmExcludeOptions: [],
    availableFormRouteOptions: [],
  },
  selected: {
    ingredient: {
      include: new Set(),
      exclude: new Set(),
    },
    vtm: {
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
  resultsVmpsWrap: document.getElementById("results-vmps-wrap"),
  resultsVmpsBody: document.getElementById("results-vmps-body"),
  resultsVmpsHead: document.getElementById("results-vmps-head"),
  resultsBnfWrap: document.getElementById("results-bnf-wrap"),
  resultsBnfBody: document.getElementById("results-bnf-body"),
  resultsTabs: [...document.querySelectorAll("[data-results-tab]")],
  showOnlyMatchingToggle: document.getElementById("show-only-matching-toggle"),
  addFilterSelect: document.getElementById("add-filter-select"),
  modalBackdrop: document.getElementById("modal-backdrop"),
  detailsModal: document.getElementById("details-modal"),
  detailsModalClose: document.getElementById("details-modal-close"),
  detailsModalTitle: document.getElementById("details-modal-title"),
  detailsModalMeta: document.getElementById("details-modal-meta"),
  detailsModalIngredientsSection: document.getElementById("details-modal-ingredients-section"),
  detailsModalIngredients: document.getElementById("details-modal-ingredients"),
  detailsModalFormRoutesSection: document.getElementById("details-modal-form-routes-section"),
  detailsModalFormRoutes: document.getElementById("details-modal-form-routes"),
  detailsModalVmpsSection: document.getElementById("details-modal-vmps-section"),
  detailsModalVmps: document.getElementById("details-modal-vmps"),
  detailsModalAmpsSection: document.getElementById("details-modal-amps-section"),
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
  vtm: {
    includeSearch: document.getElementById("vtm-include-search"),
    includePicker: document.getElementById("vtm-include-picker"),
    excludeSearch: document.getElementById("vtm-exclude-search"),
    excludePicker: document.getElementById("vtm-exclude-picker"),
    includeGroup: document.getElementById("filter-vtm-include"),
    excludeGroup: document.getElementById("filter-vtm-exclude"),
    includeSummary: document.getElementById("summary-vtm-include"),
    excludeSummary: document.getElementById("summary-vtm-exclude"),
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
  vtm: {
    include: "includeVtm",
    exclude: "excludeVtm",
  },
  formRoute: {
    include: "includeFormRoute",
    exclude: "excludeFormRoute",
  },
};

const DISPLAY_STATE_KEYS = {
  resultsTab: "resultsTab",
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
  return FILTER_KEYS_IN_ORDER.filter((key) => state.activeFilters[key]);
}

function getAllowedIds(kind) {
  const options = kind === "ingredient"
    ? state.ingredientOptions
    : kind === "vtm"
      ? state.vtmOptions
      : state.formRouteOptions;
  return new Set(options.map((item) => item.id));
}

function syncUrlFromState(historyMode = "push") {
  const params = new URLSearchParams();

  for (const kind of FILTER_KINDS) {
    for (const mode of FILTER_MODES) {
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
  if (state.display.resultsTab !== "vmps") {
    params.set(DISPLAY_STATE_KEYS.resultsTab, state.display.resultsTab);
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
  state.display.resultsTab = "vmps";
  state.display.showOnlyMatching = true;
  state.activeFilters = {
    "ingredient:include": true,
    "ingredient:exclude": false,
    "vtm:include": false,
    "vtm:exclude": false,
    "formRoute:include": false,
    "formRoute:exclude": false,
  };

  if (params.has(DISPLAY_STATE_KEYS.resultsTab)) {
    state.display.resultsTab = params.get(DISPLAY_STATE_KEYS.resultsTab) === "bnf" ? "bnf" : "vmps";
  }
  if (params.has(DISPLAY_STATE_KEYS.showOnlyMatching)) {
    state.display.showOnlyMatching = params.get(DISPLAY_STATE_KEYS.showOnlyMatching) !== "0";
  }

  for (const kind of FILTER_KINDS) {
    const allowedIds = getAllowedIds(kind);
    for (const mode of FILTER_MODES) {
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
  state.derived.availableVtmExcludeOptions = getAvailableVtmExcludeOptions();
  state.derived.availableFormRouteOptions = getAvailableFormRouteOptions();
}

function renderActiveFilters() {
  for (const kind of FILTER_KINDS) {
    for (const mode of FILTER_MODES) {
      const visible = isFilterActive(kind, mode);
      const group = ui[kind][`${mode}Group`];
      group.hidden = !visible;
      group.open = visible && state.activeFilterWidget === filterKey(kind, mode);
      group.dataset.active = String(group.open);
      ui[kind][`${mode}Summary`].textContent = group.open ? "" : getFilterSummary(kind, mode);
    }
  }

  const options = [
    { value: "ingredient:include", label: "Ingredients" },
    { value: "ingredient:exclude", label: "Ingredients (excluded)" },
    { value: "vtm:include", label: "VTM" },
    { value: "vtm:exclude", label: "VTM (excluded)" },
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
  for (const tab of ui.resultsTabs) {
    const active = tab.dataset.resultsTab === state.display.resultsTab;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  }
}

function getFilterSummary(kind, mode) {
  const map = kind === "ingredient"
    ? state.ingredientMap
    : kind === "vtm"
      ? state.vtmMap
      : state.formRouteMap;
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

  if (!changedKind || changedKind === "ingredient" || changedKind === "vtm") {
    updateDerivedState();
    renderPicker("ingredient", "include");
    renderPicker("ingredient", "exclude");
    renderPicker("vtm", "include");
    renderPicker("vtm", "exclude");
    renderPicker("formRoute", "include");
    renderPicker("formRoute", "exclude");
  } else if (changedKind === "formRoute") {
    renderPicker("formRoute", "include");
    renderPicker("formRoute", "exclude");
  } else {
    renderPicker("ingredient", "include");
    renderPicker("ingredient", "exclude");
    renderPicker("vtm", "include");
    renderPicker("vtm", "exclude");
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
  const options = getPickerOptions(kind, mode);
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

function getPickerOptions(kind, mode) {
  if (kind === "ingredient" && mode === "exclude") {
    return state.derived.availableIngredientExcludeOptions;
  }
  if (kind === "vtm" && mode === "exclude") {
    return state.derived.availableVtmExcludeOptions;
  }
  if (kind === "formRoute") {
    return state.derived.availableFormRouteOptions;
  }
  if (kind === "ingredient") {
    return state.ingredientOptions;
  }
  return state.vtmOptions;
}

function idsForKind(record, kind) {
  if (kind === "ingredient") {
    return record.ingredient_id || [];
  }
  if (kind === "vtm") {
    return record.vtm_id == null ? [] : [record.vtm_id];
  }
  return record.form_route_id || [];
}

function getAvailableIngredientExcludeOptions() {
  const availableIds = new Set(state.selected.ingredient.exclude);

  for (const record of state.vmpRecords) {
    if (!matchesVmp(record)) {
      continue;
    }

    if (!matchesIncludeDimension(idsForKind(record, "formRoute"), "formRoute")) {
      continue;
    }

    for (const id of idsForKind(record, "ingredient")) {
      const key = String(id);
      if (!state.selected.ingredient.include.has(key)) {
        availableIds.add(key);
      }
    }
  }

  return state.ingredientOptions.filter((option) => availableIds.has(option.id));
}

function getAvailableVtmExcludeOptions() {
  const availableIds = new Set(state.selected.vtm.exclude);

  for (const record of state.vmpRecords) {
    if (!matchesVmp(record)) {
      continue;
    }

    if (!matchesIncludeDimension(idsForKind(record, "formRoute"), "formRoute")) {
      continue;
    }

    for (const id of idsForKind(record, "vtm")) {
      const key = String(id);
      if (!state.selected.vtm.include.has(key)) {
        availableIds.add(key);
      }
    }
  }

  return state.vtmOptions.filter((option) => availableIds.has(option.id));
}

function getAvailableFormRouteOptions() {
  const availableIds = new Set();

  for (const record of state.vmpRecords) {
    if (!matchesVmp(record)) {
      continue;
    }

    for (const id of idsForKind(record, "formRoute")) {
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
  state.activeFilters[filterKey(kind, mode)] = false;
  clearFilter(kind, mode);
  if (state.activeFilterWidget === filterKey(kind, mode)) {
    state.activeFilterWidget = getVisibleFilterKeys()[0] || "";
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

function bnfNameFor(code) {
  return state.bnfMap.get(String(code)) || "";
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
  return matchesIncludeDimension(idsForKind(vmp, "ingredient"), "ingredient")
    && matchesIncludeDimension(idsForKind(vmp, "vtm"), "vtm");
}

function hasActiveFilters() {
  return FILTER_KINDS.some((kind) => {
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
          ingredientExcluded: isExcludedByDimension(idsForKind(record, "ingredient"), "ingredient"),
          vtmExcluded: isExcludedByDimension(idsForKind(record, "vtm"), "vtm"),
          formRouteExcluded: isExcludedByDimension(idsForKind(record, "formRoute"), "formRoute"),
          formRouteIncluded: matchesIncludeDimension(idsForKind(record, "formRoute"), "formRoute"),
        };
        group.vmps.set(vmpId, vmpGroup);
      }
  }

  return [...ingredientGroups.values()]
    .map((group) => {
      const vmps = [...group.vmps.values()]
        .map((vmpGroup) => ({
          ...vmpGroup,
          amps: [...vmpGroup.amps].sort((a, b) => a.name.localeCompare(b.name)),
        }))
        .sort((a, b) => a.vmp.name.localeCompare(b.vmp.name));

      const allExcluded = vmps.length > 0 && vmps.every((vmpGroup) => {
        return vmpGroup.ingredientExcluded || vmpGroup.vtmExcluded || vmpGroup.formRouteExcluded;
      });
      const allUnmatched = !allExcluded && vmps.length > 0 && vmps.every((vmpGroup) => !isMatchingVmpGroup(vmpGroup));

      return {
        ...group,
        vmps,
        allExcluded,
        allUnmatched,
      };
    })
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

  ui.detailsModalIngredientsSection.hidden = false;
  ui.detailsModalFormRoutesSection.hidden = false;
  ui.detailsModalIngredients.innerHTML = ingredientMarkupFor(vmpGroup.vmp);
  ui.detailsModalFormRoutes.innerHTML = formRouteMarkupFor(vmpGroup.vmp);
  ui.detailsModalVmpsSection.hidden = true;
  ui.detailsModalAmpsSection.hidden = false;
  ui.detailsModalVmps.innerHTML = "";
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

function listMarkup(values) {
  if (!values.length) {
    return '<span class="empty">None recorded</span>';
  }
  return `<span>${values.join(", ")}</span>`;
}

function openBnfModal(bnfRow) {
  const vmps = state.vmpRecords
    .filter((record) => (record.bnf_code || "") === bnfRow.code)
    .sort((a, b) => a.name.localeCompare(b.name));

  ui.detailsModalTitle.textContent = bnfRow.code;
  const metaBits = [];
  if (bnfRow.name) {
    metaBits.push(bnfRow.name);
  }
  metaBits.push(`${vmps.length.toLocaleString()} VMP${vmps.length === 1 ? "" : "s"}`);
  ui.detailsModalMeta.textContent = metaBits.join(" • ");
  ui.detailsModalIngredientsSection.hidden = true;
  ui.detailsModalFormRoutesSection.hidden = true;
  ui.detailsModalIngredients.innerHTML = "";
  ui.detailsModalFormRoutes.innerHTML = "";
  ui.detailsModalVmpsSection.hidden = false;
  ui.detailsModalAmpsSection.hidden = true;
  ui.detailsModalVmps.innerHTML = "";
  ui.detailsModalAmps.innerHTML = "";

  for (const vmp of vmps) {
    const ingredientsMarkup = blankIfEmpty(vmp.ingredient_id || [], state.ingredientMap);
    const formRoutesMarkup = blankIfEmpty(vmp.form_route_id || [], state.formRouteMap);
    const item = document.createElement("li");
    item.className = "details-vmp-item";
    item.innerHTML = `
      <div class="details-vmp-name">${vmp.name}</div>
      ${ingredientsMarkup ? `<div class="details-vmp-meta"><strong>Ingredients:</strong> ${ingredientsMarkup}</div>` : ""}
      ${formRoutesMarkup ? `<div class="details-vmp-meta"><strong>Form / Route:</strong> ${formRoutesMarkup}</div>` : ""}
    `;
    ui.detailsModalVmps.appendChild(item);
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
  if (vmpGroup.ingredientExcluded || vmpGroup.vtmExcluded || vmpGroup.formRouteExcluded) {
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
  if (group.allExcluded) {
    row.classList.add("is-excluded");
  } else if (group.allUnmatched) {
    row.classList.add("is-unmatched");
  }

  const cell = document.createElement("td");
  cell.colSpan = shouldShowFormRoutes() ? 2 : 1;
  cell.className = "ingredient-row-cell";
  cell.textContent = group.name;
  row.appendChild(cell);

  return row;
}

function buildBnfRows(tree) {
  const rows = new Map();

  for (const group of tree) {
    for (const vmpGroup of group.vmps) {
      const code = vmpGroup.vmp.bnf_code || "";
      if (!code) {
        continue;
      }

      let row = rows.get(code);
      if (!row) {
        row = {
          code,
          name: bnfNameFor(code),
          hasMatch: false,
          hasExcluded: false,
          hasUnmatched: false,
          vmps: new Set(),
          amps: new Set(),
          ingredientIds: new Set(),
          formRouteIds: new Set(),
        };
        rows.set(code, row);
      }

      row.vmps.add(vmpGroup.vmp);
      for (const amp of vmpGroup.amps) {
        row.amps.add(amp);
      }
      for (const id of vmpGroup.vmp.ingredient_id || []) {
        row.ingredientIds.add(String(id));
      }
      for (const id of vmpGroup.vmp.form_route_id || []) {
        row.formRouteIds.add(String(id));
      }

      if (isMatchingVmpGroup(vmpGroup)) {
        row.hasMatch = true;
      } else if (vmpGroup.ingredientExcluded || vmpGroup.vtmExcluded || vmpGroup.formRouteExcluded) {
        row.hasExcluded = true;
      } else {
        row.hasUnmatched = true;
      }
    }
  }

  return [...rows.values()].sort((a, b) => a.code.localeCompare(b.code));
}

function createBnfRow(bnfRow) {
  const row = document.createElement("tr");
  row.className = "result-row";

  if (!bnfRow.hasMatch && bnfRow.hasExcluded && !bnfRow.hasUnmatched) {
    row.classList.add("is-excluded");
  } else if (!bnfRow.hasMatch) {
    row.classList.add("is-unmatched");
  }

  const codeCell = document.createElement("td");
  codeCell.className = "result-name-cell";
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "result-row-button";
  trigger.textContent = bnfRow.code;
  trigger.addEventListener("click", () => openBnfModal(bnfRow));
  codeCell.appendChild(trigger);
  row.appendChild(codeCell);

  const nameCell = document.createElement("td");
  nameCell.className = "result-form-route-cell";
  nameCell.textContent = bnfRow.name;
  row.appendChild(nameCell);
  return row;
}

function isMatchingVmpGroup(vmpGroup) {
  return !vmpGroup.ingredientExcluded
    && !vmpGroup.vtmExcluded
    && !vmpGroup.formRouteExcluded
    && (!isFilterActive("formRoute", "include") || vmpGroup.formRouteIncluded);
}

function isMatchingIngredientGroup(group) {
  return group.vmps.some(isMatchingVmpGroup);
}

function renderResults() {
  ui.resultsVmpsBody.innerHTML = "";
  ui.resultsBnfBody.innerHTML = "";
  ui.resultsVmpsHead.hidden = false;

  if (!hasActiveFilters()) {
    ui.resultsSummary.hidden = true;
    ui.resultsVmpsWrap.hidden = true;
    ui.resultsBnfWrap.hidden = true;
    return;
  }

  const matches = state.vmpRecords
    .filter(matchesVmp)
    .sort((a, b) => a.name.localeCompare(b.name));
  ui.resultsSummary.hidden = false;
  ui.resultsVmpsWrap.hidden = state.display.resultsTab !== "vmps";
  ui.resultsBnfWrap.hidden = state.display.resultsTab !== "bnf";

  if (!matches.length) {
    ui.resultsSummary.textContent = "0 BNF codes / 0 VMPs / 0 AMPs";
    const row = document.createElement("tr");
    row.innerHTML = state.display.resultsTab === "bnf"
      ? '<td colspan="2" class="empty py-3">No BNF codes match the current filters.</td>'
      : '<td colspan="2" class="empty py-3">No medications match the current filters.</td>';
    if (state.display.resultsTab === "bnf") {
      ui.resultsBnfBody.appendChild(row);
    } else {
      ui.resultsVmpsBody.appendChild(row);
    }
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
  const bnfRows = buildBnfRows(tree);
  const matchingBnfCount = bnfRows.filter((row) => row.hasMatch).length;

  ui.resultsSummary.textContent = `${matchingBnfCount.toLocaleString()} BNF code${matchingBnfCount === 1 ? "" : "s"} / ${vmpCount.toLocaleString()} VMP${vmpCount === 1 ? "" : "s"} / ${ampCount.toLocaleString()} AMP${ampCount === 1 ? "" : "s"}`;

  if (state.display.resultsTab === "bnf") {
    const fragment = document.createDocumentFragment();
    for (const bnfRow of bnfRows) {
      if (state.display.showOnlyMatching && !bnfRow.hasMatch) {
        continue;
      }
      fragment.appendChild(createBnfRow(bnfRow));
    }
    ui.resultsBnfBody.appendChild(fragment);
    return;
  }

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

  ui.resultsVmpsBody.appendChild(fragment);
}

function wireEvents() {
  for (const kind of FILTER_KINDS) {
    for (const mode of FILTER_MODES) {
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

  ui.resultsTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.display.resultsTab = tab.dataset.resultsTab;
      renderActiveFilters();
      renderResults();
      syncUrlFromState();
    });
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
    const [medications, ingredients, vtms, formRoutes, bnfCodes] = await Promise.all([
      loadJson("./medication.json"),
      loadJson("./ingredient.json"),
      loadJson("./vtm.json"),
      loadJson("./form_route.json"),
      loadJson("./bnf.json"),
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
    state.vtmOptions = vtms
      .map((item) => ({ id: String(item.id), name: item.name, search: normalizeText(item.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    state.formRouteOptions = formRoutes
      .map((item) => ({ id: String(item.id), name: item.name, search: normalizeText(item.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    state.bnfMap = new Map(bnfCodes.map((item) => [String(item.code), item.name]));

    state.ingredientMap = new Map(state.ingredientOptions.map((item) => [item.id, item.name]));
    state.vtmMap = new Map(state.vtmOptions.map((item) => [item.id, item.name]));
    state.formRouteMap = new Map(state.formRouteOptions.map((item) => [item.id, item.name]));
    hydrateStateFromUrl();
    ui.showOnlyMatchingToggle.checked = state.display.showOnlyMatching;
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
