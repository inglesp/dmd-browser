const FILTER_KINDS = ["ingredient", "vtm", "formRoute", "bnf"];
const FILTER_MODES = ["include", "exclude"];
const GENERIC_BRAND_FILTER_KEY = "genericBrand";
const FILTER_KEYS_IN_ORDER = [
  "bnf:include",
  "bnf:exclude",
  GENERIC_BRAND_FILTER_KEY,
  "ingredient:include",
  "ingredient:exclude",
  "vtm:include",
  "vtm:exclude",
  "formRoute:include",
  "formRoute:exclude",
];
const BNF_LEVEL_LABELS = {
  1: "Chapter",
  2: "Section",
  3: "Paragraph",
  4: "Subparagraph",
  5: "Chemical substance",
  6: "Product",
  7: "Presentation",
};

const state = {
  vmps: [],
  vmpRecords: [],
  ampsByVmpId: new Map(),
  medicationsById: new Map(),
  ingredientOptions: [],
  vtmOptions: [],
  formRouteOptions: [],
  bnfOptions: [],
  bnfMap: new Map(),
  bnfOptionMap: new Map(),
  bnfPresentationOptions: [],
  ingredientMap: new Map(),
  vtmMap: new Map(),
  formRouteMap: new Map(),
  display: {
    resultsTab: "vmpsByIngredient",
    showOnlyMatching: true,
  },
  activeFilterWidget: "bnf:include",
  activeFilters: {
    "ingredient:include": false,
    "ingredient:exclude": false,
    "vtm:include": false,
    "vtm:exclude": false,
    "formRoute:include": false,
    "formRoute:exclude": false,
    "bnf:include": true,
    "bnf:exclude": false,
    [GENERIC_BRAND_FILTER_KEY]: false,
  },
  derived: {
    availableIngredientExcludeOptions: [],
    availableVtmExcludeOptions: [],
    availableFormRouteOptions: [],
    availableBnfExcludeOptions: [],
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
    bnf: {
      include: new Set(),
      exclude: new Set(),
    },
    genericBrand: "",
  },
};

const ui = {
  loading: document.getElementById("loading"),
  error: document.getElementById("error"),
  appContent: document.getElementById("app-content"),
  filters: document.getElementById("filters"),
  resultsSummary: document.getElementById("results-summary"),
  resultsExplanation: document.getElementById("results-explanation"),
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
  detailsModalBrandsSection: document.getElementById("details-modal-brands-section"),
  detailsModalBrands: document.getElementById("details-modal-brands"),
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
  bnf: {
    includeSearch: document.getElementById("bnf-include-search"),
    includePicker: document.getElementById("bnf-include-picker"),
    excludeSearch: document.getElementById("bnf-exclude-search"),
    excludePicker: document.getElementById("bnf-exclude-picker"),
    includeGroup: document.getElementById("filter-bnf-include"),
    excludeGroup: document.getElementById("filter-bnf-exclude"),
    includeSummary: document.getElementById("summary-bnf-include"),
    excludeSummary: document.getElementById("summary-bnf-exclude"),
  },
  genericBrand: {
    group: document.getElementById("filter-generic-brand"),
    summary: document.getElementById("summary-generic-brand"),
    options: document.getElementById("generic-brand-options"),
    radios: [...document.querySelectorAll('input[name="generic-brand"]')],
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
  bnf: {
    include: "includeBnf",
    exclude: "excludeBnf",
  },
  genericBrand: "genericBrand",
};

const DISPLAY_STATE_KEYS = {
  resultsTab: "resultsTab",
  showOnlyMatching: "showOnlyMatching",
};

function isDrugBnfCode(code) {
  return /^[01]/.test(String(code || ""));
}

function isGenericPresentationCode(code) {
  const value = String(code || "");
  return value.length === 15
    && value.slice(9, 11) === "AA"
    && value.slice(11, 13) === value.slice(13, 15);
}

function isBrandedPresentationCode(code) {
  const value = String(code || "");
  return value.length === 15 && !isGenericPresentationCode(value);
}

function matchesGenericBrandSelectionForCode(code) {
  if (!state.activeFilters[GENERIC_BRAND_FILTER_KEY] || !state.selected.genericBrand) {
    return true;
  }
  if (state.selected.genericBrand === "generic") {
    return isGenericPresentationCode(code);
  }
  if (state.selected.genericBrand === "branded") {
    return isBrandedPresentationCode(code);
  }
  return true;
}

function matchesGenericBrandSelectionForVmp(vmp) {
  if (!state.activeFilters[GENERIC_BRAND_FILTER_KEY] || !state.selected.genericBrand) {
    return true;
  }
  if (matchesGenericBrandSelectionForCode(vmp.bnf_code)) {
    return true;
  }
  const amps = state.ampsByVmpId.get(String(vmp.id)) || [];
  return amps.some((amp) => matchesGenericBrandSelectionForCode(amp.bnf_code));
}

function deriveStrengthFormulationCode(code) {
  const value = String(code || "");
  if (!isGenericPresentationCode(value)) {
    return "";
  }
  return `${value.slice(0, 9)}_${value.slice(11, 13)}`;
}

function normalizeStrengthFormulationName(name) {
  return String(name || "").replace(/^Generic\s+/i, "");
}

function isDerivedStrengthFormulationCode(code) {
  return /^[A-Z0-9]{9}_[A-Z0-9]{2}$/.test(String(code || ""));
}

function matchesDerivedStrengthFormulationSelection(presentationCode, derivedCode) {
  const value = String(presentationCode || "");
  const [chemicalSubstanceCode, suffix] = String(derivedCode || "").split("_");
  return value.length === 15
    && value.startsWith(chemicalSubstanceCode)
    && value.slice(13, 15) === suffix;
}

function buildBnfOptions(bnfCodes) {
  const derivedLevel6 = new Map();

  for (const item of bnfCodes) {
    if (item.level !== 7 || !isDrugBnfCode(item.code) || !isGenericPresentationCode(item.code)) {
      continue;
    }

    const id = deriveStrengthFormulationCode(item.code);
    if (!id || derivedLevel6.has(id)) {
      continue;
    }
    const name = normalizeStrengthFormulationName(item.name);

    derivedLevel6.set(id, {
      id,
      level: 6,
      name,
      label: `${name} (${BNF_LEVEL_LABELS[6]})`,
      search: normalizeText(`${id} ${name} ${BNF_LEVEL_LABELS[6]}`),
    });
  }

  const baseLevels = bnfCodes
    .filter((item) => item.level <= 5 && isDrugBnfCode(item.code))
    .map((item) => {
      const id = String(item.code);
      const levelLabel = BNF_LEVEL_LABELS[item.level] || `Level ${item.level}`;
      return {
        id,
        level: item.level,
        name: item.name,
        label: `${item.name} (${levelLabel})`,
        search: normalizeText(`${id} ${item.name} ${levelLabel}`),
      };
    });

  return [...baseLevels, ...derivedLevel6.values()]
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

function normalizeText(value) {
  return String(value || "").toLowerCase();
}

function matchesOptionSearch(option, searchTerm, kind) {
  if (!searchTerm) {
    return true;
  }

  if (kind === "bnf") {
    return option.id.toLowerCase().startsWith(searchTerm)
      || normalizeText(option.name).includes(searchTerm);
  }

  return option.search.includes(searchTerm);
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
      : kind === "formRoute"
        ? state.formRouteOptions
        : state.bnfOptions;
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

  if (state.activeFilters[GENERIC_BRAND_FILTER_KEY] && state.selected.genericBrand) {
    params.set(URL_STATE_KEYS.genericBrand, state.selected.genericBrand);
  }

  if (!state.display.showOnlyMatching) {
    params.set(DISPLAY_STATE_KEYS.showOnlyMatching, "0");
  }
  if (state.display.resultsTab !== "vmpsByIngredient") {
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
  const hasFilterParams = FILTER_KINDS.some((kind) => {
    return FILTER_MODES.some((mode) => params.has(URL_STATE_KEYS[kind][mode]));
  }) || params.has(URL_STATE_KEYS.genericBrand);
  state.display.resultsTab = "vmpsByIngredient";
  state.display.showOnlyMatching = true;
  state.activeFilters = {
    "ingredient:include": false,
    "ingredient:exclude": false,
    "vtm:include": false,
    "vtm:exclude": false,
    "formRoute:include": false,
    "formRoute:exclude": false,
    "bnf:include": !hasFilterParams,
    "bnf:exclude": false,
    [GENERIC_BRAND_FILTER_KEY]: false,
  };
  state.selected.genericBrand = "";

  if (params.has(DISPLAY_STATE_KEYS.resultsTab)) {
    const value = params.get(DISPLAY_STATE_KEYS.resultsTab);
    state.display.resultsTab = ["vmpsByIngredient", "vmpsByVtm", "bnf"].includes(value)
      ? value
      : "vmpsByIngredient";
  }
  state.display.showOnlyMatching = !params.has(DISPLAY_STATE_KEYS.showOnlyMatching)
    || params.get(DISPLAY_STATE_KEYS.showOnlyMatching) !== "0";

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

  const genericBrandValue = params.get(URL_STATE_KEYS.genericBrand);
  if (["generic", "branded"].includes(genericBrandValue)) {
    state.selected.genericBrand = genericBrandValue;
    state.activeFilters[GENERIC_BRAND_FILTER_KEY] = true;
  }

  if (params.toString()) {
    state.activeFilterWidget = "";
  }
}

function updateDerivedState() {
  state.derived.availableIngredientExcludeOptions = getAvailableIngredientExcludeOptions();
  state.derived.availableVtmExcludeOptions = getAvailableVtmExcludeOptions();
  state.derived.availableFormRouteOptions = getAvailableFormRouteOptions();
  state.derived.availableBnfExcludeOptions = getAvailableBnfExcludeOptions();
}

function renderActiveFilters() {
  const filterStack = ui.filters.querySelector(".filter-stack");
  const addFilterRow = ui.addFilterSelect.closest(".filter-add-row");
  for (const key of FILTER_KEYS_IN_ORDER) {
    if (key === GENERIC_BRAND_FILTER_KEY) {
      const visible = state.activeFilters[GENERIC_BRAND_FILTER_KEY];
      const group = ui.genericBrand.group;
      group.hidden = !visible;
      group.open = visible && state.activeFilterWidget === key;
      group.dataset.active = String(group.open);
      ui.genericBrand.summary.textContent = group.open ? "" : getGenericBrandSummary();
      for (const radio of ui.genericBrand.radios) {
        radio.checked = radio.value === state.selected.genericBrand;
      }
      filterStack.insertBefore(group, addFilterRow);
      continue;
    }

    const [kind, mode] = key.split(":");
    const visible = isFilterActive(kind, mode);
    const group = ui[kind][`${mode}Group`];
    group.hidden = !visible;
    group.open = visible && state.activeFilterWidget === key;
    group.dataset.active = String(group.open);
    ui[kind][`${mode}Summary`].textContent = group.open ? "" : getFilterSummary(kind, mode);
    filterStack.insertBefore(group, addFilterRow);
  }

  const options = [
    { value: "bnf:include", label: "BNF hierarchy" },
    { value: "bnf:exclude", label: "BNF hierarchy (excluded)" },
    { value: GENERIC_BRAND_FILTER_KEY, label: "Generic/branded" },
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
      : kind === "formRoute"
        ? state.formRouteMap
        : state.bnfOptionMap;
  const values = [...state.selected[kind][mode]]
    .map((id) => {
      const value = map.get(id);
      return kind === "bnf" && value ? value.name : value || id;
    })
    .sort((a, b) => a.localeCompare(b));

  return values.length ? values.join(", ") : "No selections";
}

function getGenericBrandSummary() {
  if (state.selected.genericBrand === "generic") {
    return "Generic";
  }
  if (state.selected.genericBrand === "branded") {
    return "Branded";
  }
  return "No selection";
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

function updateViewFromState(syncUrl = true, changedKind = null, historyMode = "push", skipPickerKey = "") {
  renderActiveFilters();
  updateDerivedState();
  for (const kind of FILTER_KINDS) {
    for (const mode of FILTER_MODES) {
      if (filterKey(kind, mode) === skipPickerKey) {
        continue;
      }
      renderPicker(kind, mode);
    }
  }

  renderResults();

  if (syncUrl) {
    syncUrlFromState(historyMode);
  }
}

function createOptionElement(option) {
  const el = document.createElement("option");
  el.value = option.id;
  el.textContent = option.label || option.name;
  return el;
}

function renderPicker(kind, mode) {
  const config = ui[kind];
  const searchTerm = normalizeText(config[`${mode}Search`].value);
  const options = getPickerOptions(kind, mode);
  const picker = config[`${mode}Picker`];
  if (!isFilterActive(kind, mode)) {
    picker.innerHTML = "";
    picker.disabled = true;
    return;
  }

  const filtered = searchTerm
    ? options.filter((option) => matchesOptionSearch(option, searchTerm, kind))
    : options;

  picker.innerHTML = "";
  picker.disabled = false;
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
  if (kind === "bnf" && mode === "exclude") {
    return state.derived.availableBnfExcludeOptions;
  }
  if (kind === "formRoute") {
    return state.derived.availableFormRouteOptions;
  }
  if (kind === "bnf") {
    return state.bnfOptions;
  }
  if (kind === "ingredient") {
    return state.ingredientOptions;
  }
  if (kind === "vtm") {
    return state.vtmOptions;
  }
  return state.formRouteOptions;
}

function idsForKind(record, kind) {
  if (kind === "ingredient") {
    return record.ingredient_id || [];
  }
  if (kind === "vtm") {
    return record.vtm_id == null ? [] : [record.vtm_id];
  }
  if (kind === "bnf") {
    return record.bnf_code ? [record.bnf_code] : [];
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

function getAvailableBnfExcludeOptions() {
  const availableIds = new Set(state.selected.bnf.exclude);

  if (!state.selected.bnf.include.size) {
    return state.bnfOptions;
  }

  for (const option of state.bnfOptions) {
    if (state.selected.bnf.include.has(option.id)) {
      continue;
    }

    if (matchesDimensionSelection(option.id, state.selected.bnf.include, "bnf")) {
      availableIds.add(option.id);
    }
  }

  return state.bnfOptions.filter((option) => availableIds.has(option.id));
}

function removeSelection(kind, mode, id) {
  state.selected[kind][mode].delete(id);
  updateViewFromState(true, kind, "push", filterKey(kind, mode));
}

function clearFilter(kind, mode) {
  state.selected[kind][mode].clear();
  ui[kind][`${mode}Search`].value = "";
}

function clearGenericBrandFilter() {
  state.selected.genericBrand = "";
  for (const radio of ui.genericBrand.radios) {
    radio.checked = false;
  }
}

function addFilter(kind, mode) {
  if (kind === GENERIC_BRAND_FILTER_KEY) {
    state.activeFilters[GENERIC_BRAND_FILTER_KEY] = true;
    state.activeFilterWidget = GENERIC_BRAND_FILTER_KEY;
    updateViewFromState(true, null);
    ui.genericBrand.radios[0]?.focus();
    return;
  }

  state.activeFilters[filterKey(kind, mode)] = true;
  state.activeFilterWidget = filterKey(kind, mode);
  updateViewFromState(true, kind);
  ui[kind][`${mode}Search`].focus();
}

function removeFilter(kind, mode) {
  if (kind === GENERIC_BRAND_FILTER_KEY) {
    state.activeFilters[GENERIC_BRAND_FILTER_KEY] = false;
    clearGenericBrandFilter();
    if (state.activeFilterWidget === GENERIC_BRAND_FILTER_KEY) {
      state.activeFilterWidget = getVisibleFilterKeys()[0] || "";
    }
    updateViewFromState(true, null);
    return;
  }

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
  updateViewFromState(true, kind, "push", filterKey(kind, mode));
}

function toggleSelection(kind, mode, id, optionElement = null) {
  if (!id) {
    return;
  }

  if (state.selected[kind][mode].has(id)) {
    state.selected[kind][mode].delete(id);
    if (optionElement) {
      optionElement.selected = false;
    }
    updateViewFromState(true, kind, "push", filterKey(kind, mode));
    return;
  }

  const oppositeSet = state.selected[kind][mode === "include" ? "exclude" : "include"];
  state.selected[kind][mode].add(id);
  oppositeSet.delete(id);
  if (optionElement) {
    optionElement.selected = true;
  }
  updateViewFromState(true, kind, "push", filterKey(kind, mode));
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

function bnfOptionNameFor(code) {
  const option = state.bnfOptionMap.get(String(code));
  if (!option) {
    return String(code);
  }
  return `${option.id} ${option.name}`;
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

function vtmNameFor(id) {
  return state.vtmMap.get(String(id)) || id;
}

function vtmGroupFor(record) {
  if (record.vtm_id == null) {
    return {
      key: "__none__",
      name: "No VTM recorded",
    };
  }

  const id = String(record.vtm_id);
  return {
    key: id,
    name: vtmNameFor(id),
  };
}

function matchesIncludeDimension(ids, kind) {
  const include = isFilterActive(kind, "include") ? state.selected[kind].include : new Set();
  const values = ids.map(String);

  if (!include.size) {
    return true;
  }

  return values.some((id) => matchesDimensionSelection(id, include, kind));
}

function isExcludedByDimension(ids, kind) {
  const exclude = isFilterActive(kind, "exclude") ? state.selected[kind].exclude : new Set();
  const values = ids.map(String);
  return exclude.size > 0 && values.some((id) => matchesDimensionSelection(id, exclude, kind));
}

function matchesDimensionSelection(value, selectedValues, kind) {
  if (kind === "bnf") {
    for (const selected of selectedValues) {
      if (isDerivedStrengthFormulationCode(selected)) {
        if (matchesDerivedStrengthFormulationSelection(value, selected)) {
          return true;
        }
        continue;
      }

      if (value.startsWith(String(selected))) {
        return true;
      }
    }
    return false;
  }

  return selectedValues.has(value);
}

function matchesVmp(vmp) {
  return matchesIncludeDimension(idsForKind(vmp, "ingredient"), "ingredient")
    && matchesIncludeDimension(idsForKind(vmp, "vtm"), "vtm")
    && matchesIncludeDimension(idsForKind(vmp, "bnf"), "bnf")
    && matchesGenericBrandSelectionForVmp(vmp);
}

function getBnfPresentationTypeCounts(bnfRows) {
  if (state.selected.genericBrand === "generic") {
    const genericCount = bnfRows.filter((row) => row.hasMatch && isGenericPresentationCode(row.code)).length;
    return {
      generic: genericCount,
      branded: 0,
      total: genericCount,
    };
  }

  if (state.selected.genericBrand === "branded") {
    const brandedCount = bnfRows.filter((row) => row.hasMatch && isGenericPresentationCode(row.code)).length;
    return {
      generic: 0,
      branded: brandedCount,
      total: brandedCount,
    };
  }

  const genericCount = bnfRows.filter((row) => row.hasMatch && isGenericPresentationCode(row.code)).length;
  const brandedCount = bnfRows.filter((row) => row.hasMatch && isBrandedPresentationCode(row.code)).length;
  return {
    generic: genericCount,
    branded: brandedCount,
    total: genericCount + brandedCount,
  };
}

function hasActiveFilters() {
  return FILTER_KINDS.some((kind) => {
    return (isFilterActive(kind, "include") && state.selected[kind].include.size)
      || (isFilterActive(kind, "exclude") && state.selected[kind].exclude.size);
  }) || (state.activeFilters[GENERIC_BRAND_FILTER_KEY] && Boolean(state.selected.genericBrand));
}

function buildResultTree(matches, groupingKind = "ingredient") {
  const groups = new Map();

  for (const record of matches) {
    const topLevelGroup = groupingKind === "vtm" ? vtmGroupFor(record) : ingredientGroupFor(record);
    let group = groups.get(topLevelGroup.key);
      if (!group) {
        group = {
          id: topLevelGroup.key,
          name: topLevelGroup.name,
          vmps: new Map(),
        };
        groups.set(topLevelGroup.key, group);
      }

    const vmpId = String(record.id);
    let vmpGroup = group.vmps.get(vmpId);
      if (!vmpGroup) {
        const allAmps = state.ampsByVmpId.get(vmpId) || [];
        vmpGroup = {
          vmp: record,
          amps: allAmps.filter((amp) => matchesGenericBrandSelectionForCode(amp.bnf_code)),
          ingredientExcluded: isExcludedByDimension(idsForKind(record, "ingredient"), "ingredient"),
          vtmExcluded: isExcludedByDimension(idsForKind(record, "vtm"), "vtm"),
          formRouteExcluded: isExcludedByDimension(idsForKind(record, "formRoute"), "formRoute"),
          formRouteIncluded: matchesIncludeDimension(idsForKind(record, "formRoute"), "formRoute"),
          bnfExcluded: isExcludedByDimension(idsForKind(record, "bnf"), "bnf"),
          genericBrandIncluded: matchesGenericBrandSelectionForCode(record.bnf_code)
            || allAmps.some((amp) => matchesGenericBrandSelectionForCode(amp.bnf_code)),
        };
        group.vmps.set(vmpId, vmpGroup);
      }
  }

  return [...groups.values()]
    .map((group) => {
      const vmps = [...group.vmps.values()]
        .map((vmpGroup) => ({
          ...vmpGroup,
          amps: [...vmpGroup.amps].sort((a, b) => a.name.localeCompare(b.name)),
        }))
        .sort((a, b) => a.vmp.name.localeCompare(b.vmp.name));

      const allExcluded = vmps.length > 0 && vmps.every((vmpGroup) => {
        return vmpGroup.ingredientExcluded
          || vmpGroup.vtmExcluded
          || vmpGroup.formRouteExcluded
          || vmpGroup.bnfExcluded;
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
  ui.detailsModalBrandsSection.hidden = true;
  ui.detailsModalIngredients.innerHTML = ingredientMarkupFor(vmpGroup.vmp);
  ui.detailsModalFormRoutes.innerHTML = formRouteMarkupFor(vmpGroup.vmp);
  ui.detailsModalBrands.innerHTML = "";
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

function getEquivalentBnfPresentationOptions(code) {
  const value = String(code || "");
  if (isGenericPresentationCode(value)) {
    const chemicalSubstanceCode = value.slice(0, 9);
    const suffix = value.slice(13, 15);
    return state.bnfPresentationOptions
      .filter((option) => option.id.startsWith(chemicalSubstanceCode) && option.id.slice(13, 15) === suffix)
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  return state.bnfPresentationOptions
    .filter((option) => option.id === value)
    .sort((a, b) => a.id.localeCompare(b.id));
}

function openBnfModal(bnfRow) {
  const presentations = getEquivalentBnfPresentationOptions(bnfRow.code);
  const brandedPresentations = presentations.filter((presentation) => isBrandedPresentationCode(presentation.id));
  const relatedRecords = state.vmps.filter((record) => presentations.some((presentation) => presentation.id === String(record.bnf_code || "")));
  const vmpGroups = new Map();

  for (const record of relatedRecords) {
    const vmp = record.is_amp
      ? state.medicationsById.get(String(record.vmp_id))
      : record;
    if (!vmp || vmp.is_amp) {
      continue;
    }

    const key = String(vmp.id);
    if (vmpGroups.has(key)) {
      continue;
    }

    const amps = (state.ampsByVmpId.get(key) || [])
      .filter((amp) => presentations.some((presentation) => presentation.id === String(amp.bnf_code || "")))
      .sort((a, b) => a.name.localeCompare(b.name));
    vmpGroups.set(key, {
      vmp,
      amps,
    });
  }

  ui.detailsModalTitle.textContent = bnfRow.name;
  ui.detailsModalMeta.textContent = "";
  ui.detailsModalIngredientsSection.hidden = true;
  ui.detailsModalFormRoutesSection.hidden = true;
  ui.detailsModalBrandsSection.hidden = brandedPresentations.length === 0;
  ui.detailsModalIngredients.innerHTML = "";
  ui.detailsModalFormRoutes.innerHTML = "";
  ui.detailsModalBrands.innerHTML = "";
  ui.detailsModalVmpsSection.hidden = false;
  ui.detailsModalAmpsSection.hidden = true;
  ui.detailsModalVmps.innerHTML = "";
  ui.detailsModalAmps.innerHTML = "";

  for (const presentation of brandedPresentations) {
    const item = document.createElement("li");
    item.className = "details-vmp-item";
    item.innerHTML = `
      <div class="details-vmp-name">${presentation.name}</div>
    `;
    ui.detailsModalBrands.appendChild(item);
  }

  const orderedVmpGroups = [...vmpGroups.values()].sort((a, b) => a.vmp.name.localeCompare(b.vmp.name));
  if (!orderedVmpGroups.length) {
    const item = document.createElement("li");
    item.className = "empty";
    item.textContent = "No VMPs.";
    ui.detailsModalVmps.appendChild(item);
  }

  for (const vmpGroup of orderedVmpGroups) {
    const item = document.createElement("li");
    item.className = "details-vmp-item";

    const name = document.createElement("div");
    name.className = "details-vmp-name";
    name.textContent = vmpGroup.vmp.name;
    item.appendChild(name);

    const ampList = document.createElement("ul");
    ampList.className = "details-vmp-amp-list";
    if (!vmpGroup.amps.length) {
      const ampItem = document.createElement("li");
      ampItem.className = "empty";
      ampItem.textContent = "No AMPs.";
      ampList.appendChild(ampItem);
    } else {
      for (const amp of vmpGroup.amps) {
        const ampItem = document.createElement("li");
        ampItem.textContent = amp.name;
        ampList.appendChild(ampItem);
      }
    }

    item.appendChild(ampList);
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
  if (vmpGroup.ingredientExcluded || vmpGroup.vtmExcluded || vmpGroup.formRouteExcluded || vmpGroup.bnfExcluded) {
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

function createGroupRow(group) {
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

  function ensureRow(code) {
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
    return row;
  }

  for (const group of tree) {
    for (const vmpGroup of group.vmps) {
      for (const medication of [vmpGroup.vmp, ...vmpGroup.amps]) {
        const code = medication.bnf_code || "";
        if (!code) {
          continue;
        }

        const row = ensureRow(code);
        row.vmps.add(vmpGroup.vmp);
        if (medication.is_amp) {
          row.amps.add(medication);
        }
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
        } else if (vmpGroup.ingredientExcluded || vmpGroup.vtmExcluded || vmpGroup.formRouteExcluded || vmpGroup.bnfExcluded) {
          row.hasExcluded = true;
        } else {
          row.hasUnmatched = true;
        }
      }
    }
  }

  for (const option of getMatchingBnfPresentationOptions()) {
    if (rows.has(option.id)) {
      continue;
    }

    rows.set(option.id, {
      code: option.id,
      name: option.name,
      hasMatch: true,
      hasExcluded: false,
      hasUnmatched: false,
      vmps: new Set(),
      amps: new Set(),
      ingredientIds: new Set(),
      formRouteIds: new Set(),
    });
  }

  return [...rows.values()].sort((a, b) => a.code.localeCompare(b.code));
}

function getMatchingBnfPresentationOptions() {
  const selectedBnf = isFilterActive("bnf", "include") ? state.selected.bnf.include : new Set();
  if (!selectedBnf.size) {
    return [];
  }

  return state.bnfPresentationOptions.filter((option) => {
    return matchesDimensionSelection(option.id, selectedBnf, "bnf");
  });
}

function buildBnfGroups(bnfRows) {
  const groups = new Map();

  for (const row of bnfRows) {
    const chemicalSubstanceCode = row.code.length >= 9 ? row.code.slice(0, 9) : "";
    const key = chemicalSubstanceCode || "__none__";
    let group = groups.get(key);
    if (!group) {
      group = {
        id: key,
        name: chemicalSubstanceCode ? bnfNameFor(chemicalSubstanceCode) || chemicalSubstanceCode : "No chemical substance recorded",
        rows: [],
      };
      groups.set(key, group);
    }

    group.rows.push(row);
  }

  return [...groups.values()]
    .map((group) => {
      const allExcluded = group.rows.length > 0 && group.rows.every((row) => !row.hasMatch && row.hasExcluded && !row.hasUnmatched);
      const allUnmatched = !allExcluded && group.rows.length > 0 && group.rows.every((row) => !row.hasMatch);
      return {
        ...group,
        rows: group.rows.sort((a, b) => a.code.localeCompare(b.code)),
        allExcluded,
        allUnmatched,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function createBnfRow(bnfRow) {
  const row = document.createElement("tr");
  row.className = "result-row";

  if (!bnfRow.hasMatch && bnfRow.hasExcluded && !bnfRow.hasUnmatched) {
    row.classList.add("is-excluded");
  } else if (!bnfRow.hasMatch) {
    row.classList.add("is-unmatched");
  }

  const nameCell = document.createElement("td");
  nameCell.className = "result-name-cell";
  nameCell.colSpan = 2;
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "result-row-button";
  trigger.textContent = bnfRow.name;
  trigger.addEventListener("click", () => openBnfModal(bnfRow));
  nameCell.appendChild(trigger);
  row.appendChild(nameCell);
  return row;
}

function isMatchingVmpGroup(vmpGroup) {
  return !vmpGroup.ingredientExcluded
    && !vmpGroup.vtmExcluded
    && !vmpGroup.formRouteExcluded
    && !vmpGroup.bnfExcluded
    && vmpGroup.genericBrandIncluded
    && (!isFilterActive("formRoute", "include") || vmpGroup.formRouteIncluded);
}

function isMatchingIngredientGroup(group) {
  return group.vmps.some(isMatchingVmpGroup);
}

function getResultsExplanation() {
  if (state.display.resultsTab === "vmpsByIngredient") {
    return "This table shows matching VMPs grouped by ingredient(s).";
  }
  if (state.display.resultsTab === "vmpsByVtm") {
    return "This table shows matching VMPs grouped by VTM.";
  }
  return "This table shows matching generic BNF presentations grouped by chemical substance.";
}

function renderResults() {
  ui.resultsVmpsBody.innerHTML = "";
  ui.resultsBnfBody.innerHTML = "";
  ui.resultsVmpsHead.hidden = false;

  if (!hasActiveFilters()) {
    ui.resultsSummary.hidden = true;
    ui.resultsExplanation.hidden = true;
    ui.resultsVmpsWrap.hidden = true;
    ui.resultsBnfWrap.hidden = true;
    return;
  }

  const matches = state.vmpRecords
    .filter(matchesVmp)
    .sort((a, b) => a.name.localeCompare(b.name));
  ui.resultsSummary.hidden = false;
  ui.resultsExplanation.hidden = false;
  ui.resultsExplanation.textContent = getResultsExplanation();
  ui.resultsVmpsWrap.hidden = !["vmpsByIngredient", "vmpsByVtm"].includes(state.display.resultsTab);
  ui.resultsBnfWrap.hidden = state.display.resultsTab !== "bnf";

  if (!matches.length) {
    ui.resultsSummary.textContent = "0 dm+d products (0 VMPs, 0 AMPs) / 0 BNF presentations (0 generic, 0 branded)";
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

  const tree = buildResultTree(matches, state.display.resultsTab === "vmpsByVtm" ? "vtm" : "ingredient");
  const matchingGroups = tree.filter(isMatchingIngredientGroup);
  const vmpCount = matchingGroups.reduce((total, group) => {
    return total + group.vmps.filter(isMatchingVmpGroup).length;
  }, 0);
  const ampCount = matchingGroups.reduce((total, group) => {
    return total + group.vmps.reduce((groupTotal, vmpGroup) => {
      return groupTotal + (isMatchingVmpGroup(vmpGroup) ? vmpGroup.amps.length : 0);
    }, 0);
  }, 0);
  const productCount = vmpCount + ampCount;
  const bnfRows = buildBnfRows(tree);
  const bnfCounts = getBnfPresentationTypeCounts(bnfRows);

  ui.resultsSummary.textContent = `${productCount.toLocaleString()} dm+d product${productCount === 1 ? "" : "s"} (${vmpCount.toLocaleString()} VMP${vmpCount === 1 ? "" : "s"}, ${ampCount.toLocaleString()} AMP${ampCount === 1 ? "" : "s"}) / ${bnfCounts.total.toLocaleString()} BNF presentation${bnfCounts.total === 1 ? "" : "s"} (${bnfCounts.generic.toLocaleString()} generic, ${bnfCounts.branded.toLocaleString()} branded)`;

  if (state.display.resultsTab === "bnf") {
    const bnfGroups = buildBnfGroups(bnfRows);
    const fragment = document.createDocumentFragment();
    for (const group of bnfGroups) {
      const visibleRows = (state.display.showOnlyMatching
        ? group.rows.filter((row) => row.hasMatch)
        : group.rows)
        .filter((row) => !isBrandedPresentationCode(row.code));
      if (!visibleRows.length) {
        continue;
      }

      fragment.appendChild(createGroupRow(group));
      for (const bnfRow of visibleRows) {
        fragment.appendChild(createBnfRow(bnfRow));
      }
    }
    ui.resultsBnfBody.appendChild(fragment);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const group of tree) {
    if (state.display.showOnlyMatching && !isMatchingIngredientGroup(group)) {
      continue;
    }

    fragment.appendChild(createGroupRow(group));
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
        toggleSelection(kind, mode, option.value, option);
      });
      ui[kind][`${mode}Picker`].addEventListener("change", (event) => {
        toggleSelection(kind, mode, event.target.value);
      });
    }
  }

  ui.genericBrand.group.querySelector(".filter-header").addEventListener("click", (event) => {
    if (event.target.closest(".filter-remove")) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    state.activeFilterWidget = state.activeFilterWidget === GENERIC_BRAND_FILTER_KEY ? "" : GENERIC_BRAND_FILTER_KEY;
    renderActiveFilters();
  });
  ui.genericBrand.options.addEventListener("change", (event) => {
    if (event.target.name !== "generic-brand") {
      return;
    }

    state.selected.genericBrand = event.target.value;
    state.activeFilters[GENERIC_BRAND_FILTER_KEY] = true;
    updateViewFromState(true, null);
  });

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

    if (value === GENERIC_BRAND_FILTER_KEY) {
      addFilter(value);
      ui.addFilterSelect.value = "";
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

    state.vmps = normalizeMedicationRecords(medications)
      .filter((item) => isDrugBnfCode(item.bnf_code));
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
    state.bnfOptions = buildBnfOptions(bnfCodes);
    state.bnfPresentationOptions = bnfCodes
      .filter((item) => item.level === 7 && isDrugBnfCode(item.code))
      .map((item) => ({
        id: String(item.code),
        level: item.level,
        name: item.name,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
    state.bnfMap = new Map(
      bnfCodes
        .filter((item) => isDrugBnfCode(item.code))
        .map((item) => [String(item.code), item.name]),
    );
    state.bnfOptionMap = new Map(state.bnfOptions.map((item) => [item.id, item]));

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
    ui.appContent.hidden = false;
    ui.filters.hidden = false;
  } catch (error) {
    ui.loading.hidden = true;
    ui.appContent.hidden = true;
    ui.error.style.display = "block";
    ui.error.textContent = `${error.message}. Serve this directory over HTTP, for example with "python -m http.server".`;
    console.error(error);
  }
}

wireEvents();
init();
