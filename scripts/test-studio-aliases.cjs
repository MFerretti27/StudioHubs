// Run with: node scripts/test-studio-aliases.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "Resources/studiohubs/main.js"), "utf8");
const slice = (start, end) => {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first, start);
  return source.slice(first, last);
};
const studios = [
  { Id: "pixar", Name: "Pixar" },
  { Id: "old", Name: "Pixar Animation Studios" },
  { Id: "new", Name: "A NEW NAME" },
  { Id: "custom", Name: "My Studio" },
  { Id: "custom-alias", Name: "OTHER LABEL" }
];
const requests = [];
const context = {
  URLSearchParams,
  fetchJson: async url => {
    const term = new URL(url, "http://localhost").searchParams.get("SearchTerm");
    requests.push(term);
    return { Items: studios.filter(studio => studio.Name.toLowerCase().includes(term.toLowerCase())) };
  }
};
vm.createContext(context);
vm.runInContext(
  source.slice(0, source.indexOf("const DEBUG_STATE")) +
  slice("function normalizeName(value)", "function getStudioMapValue(") +
  slice("function buildStudioLookup(", "async function fetchStudioTypeCount(") +
  slice("function getStudioSearchTerms(", "function buildBundledLogoUrl("),
  context
);

async function checkEditor() {
  const html = fs.readFileSync(path.join(root, "Web/configuration.html"), "utf8");
  const start = html.indexOf("      const aliasListEl =");
  const end = html.indexOf("      async function loadConfig()", start);
  assert.ok(start >= 0 && end > start);
  assert.match(html, /case-insensitive/i);
  class Element {
    constructor(tagName = "") { this.tagName = tagName; this.children = []; this.dataset = {}; this.listeners = {}; this.value = ""; this.open = false; }
    set innerHTML(value) { if (!value) this.children = []; }
    appendChild(child) { child.parent = this; this.children.push(child); }
    remove() { this.parent.children = this.parent.children.filter(child => child !== this); }
    addEventListener(event, callback) { this.listeners[event] = callback; }
    setAttribute() {}
    focus() { this.focused = true; }
    querySelectorAll() { return this.children; }
    querySelector(selector) { return selector === "textarea" ? this.children[1] : null; }
  }
  const elements = Object.fromEntries(["aliasList", "saveAliasesBtn", "aliasesStatus"].map(id => [id, new Element()]));
  let saved;
  const editor = {
    page: { querySelector: selector => elements[selector.slice(1)] },
    document: { createElement: tag => new Element(tag) },
    headers: async () => ({ Authorization: "admin" }),
    getApiFailureMessage: (_status, text) => text,
    getCfgValue: (cfg, camel, pascal, fallback) => cfg?.[camel] ?? cfg?.[pascal] ?? fallback,
    studiosLoaded: true,
    addStudioBtn: new Element(),
    saveStudiosBtn: new Element(),
    fetch: async (_url, options) => {
      saved = JSON.parse(options.body);
      return { ok: true, json: async () => ({ config: saved }) };
    }
  };
  vm.createContext(editor);
  vm.runInContext(html.slice(start, end), editor);
  editor.renderAliases([{ name: "Pixar", aliases: ["Old alias"] }]);
  assert.equal(elements.aliasList.children[0].tagName, "details");
  assert.equal(elements.aliasList.children[0].children[0].tagName, "summary");
  assert.equal(elements.aliasList.children[0].open, false);
  elements.aliasList.children[0].children[1].value = "New Alias\n Another Alias  \n";
  editor.addAliasEntry("My Studio");
  assert.equal(elements.aliasList.children[1].children[1].value, "My Studio");
  elements.aliasList.children[1].children[1].value = " \n ";
  await elements.saveAliasesBtn.listeners.click();
  assert.equal(saved, undefined, "blank aliases must not be submitted");
  assert.match(elements.aliasesStatus.textContent, /at least one alias for My Studio/i);
  assert.equal(elements.aliasList.children[1].open, true);
  assert.equal(elements.aliasList.children[1].children[1].focused, true);
  elements.aliasList.children[1].children[1].value = Array.from({ length: 21 }, (_, index) => `Alias ${index}`).join("\n");
  await elements.saveAliasesBtn.listeners.click();
  assert.equal(saved, undefined, "too many aliases must not be submitted");
  assert.match(elements.aliasesStatus.textContent, /at most 20 aliases for My Studio/i);
  elements.aliasList.children[1].children[1].value = "Custom alias";
  await elements.saveAliasesBtn.listeners.click();
  assert.deepEqual(saved.studioHubAliases, [
    { name: "Pixar", aliases: ["New Alias", "Another Alias"] },
    { name: "My Studio", aliases: ["Custom alias"] }
  ]);
  assert.match(elements.aliasesStatus.textContent, /saved/i);
  editor.removeAliasEntry("PIXAR");
  await elements.saveAliasesBtn.listeners.click();
  assert.deepEqual(saved.studioHubAliases, [{ name: "My Studio", aliases: ["Custom alias"] }]);
}

async function checkTvModal(baseSeries, aliasSeries, closeBeforeAliases = false) {
  const classes = new Set();
  const modal = {
    root: { dataset: {}, classList: {
      add: value => classes.add(value),
      contains: value => classes.has(value),
      remove: value => classes.delete(value)
    } },
    moviesGrid: {},
    seriesGrid: {}
  };
  const renders = [];
  let resolveAliases;
  let aliasSearches = 0;
  const aliasPromise = new Promise(resolve => { resolveAliases = resolve; });
  const modalContext = {
    STUDIO_MODAL_LIMIT: 48,
    studioModalRequestSeq: 0,
    document: { body: { classList: { add() {} } } },
    getStudioModalElements: () => modal,
    getCurrentUserIdSafe: async () => "user",
    normalizeStudioIdList: ids => [...new Set(ids.filter(Boolean))],
    studioIdListKey: ids => [...ids].sort().join(","),
    resolveStudioSectionIds: async () => ["studio"],
    fetchStudioItemsByTypes: async (_user, _ids, type) => type === "Series" ? baseSeries : [],
    fetchStudioItemsByTypesViaAliases: async (_user, _title, type) => {
      if (type !== "Series") return [];
      aliasSearches++;
      return aliasPromise;
    },
    renderStudioModalGrid: (grid, items, text) => {
      if (grid === modal.seriesGrid) renders.push({ ids: Array.from(items, item => item.Id), text });
    }
  };
  vm.createContext(modalContext);
  vm.runInContext(
    slice("function mergeUniqueItemsById(", "function renderStudioModalGrid(") +
    slice("async function openStudioSectionsModal(", "async function resolveStudioSectionIds("),
    modalContext
  );
  const pending = modalContext.openStudioSectionsModal("Studio", "studio");
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(renders.map(render => render.ids), baseSeries.length ? [baseSeries.map(item => item.Id)] : []);
  assert.equal(aliasSearches, baseSeries.length < 48 ? 1 : 0);
  if (closeBeforeAliases) classes.delete("is-open");
  resolveAliases(aliasSeries);
  await pending;
  return renders;
}

async function main() {
  let result = await context.resolveStudioIdsByName("Pixar");
  assert.deepEqual([...result.studioIds].sort(), ["old", "pixar"]);

  context.applyStudioAliases([
    { name: "Pixar", aliases: ["a new name", ...Array.from({ length: 10 }, (_, index) => `Alias ${index}`)] },
    { name: "My Studio", aliases: ["other label"] }
  ]);
  result = await context.resolveStudioIdsByName("PIXAR");
  assert.deepEqual([...result.studioIds].sort(), ["new", "pixar"], "removed aliases must not match via fuzzy lookup");
  assert.ok(requests.includes("Alias 9"), "all aliases must be searched");
  result = await context.resolveStudioIdsByName("my studio");
  assert.deepEqual([...result.studioIds].sort(), ["custom", "custom-alias"]);
  result = await context.resolveStudioIdsByName("My Studio", true);
  assert.deepEqual([...result.studioIds], ["custom"], "unconfigured custom cards retain exact matching");

  context.applyStudioAliases([{ name: "Pixar", aliases: [] }]);
  result = await context.resolveStudioIdsByName("Pixar");
  assert.deepEqual([...result.studioIds], ["pixar"], "clearing aliases must retain only the card name");
  context.applyStudioAliases(null);
  result = await context.resolveStudioIdsByName("Pixar");
  assert.deepEqual([...result.studioIds].sort(), ["old", "pixar"], "default aliases must remain available");

  context.applyStudioAliases([
    { name: "Pixar", aliases: ["pixar animation studios", "disney pixar"] },
    { name: "Animation", aliases: ["pixar animation studios"] },
    { name: "Constructor", aliases: ["constructor alias"] },
    { name: "__proto__", aliases: ["prototype alias"] }
  ]);
  result = await context.resolveStudioIdsByName("Pixar");
  assert.deepEqual([...result.studioIds].sort(), ["old", "pixar"], "shared aliases must remain matched to the original card");
  assert.deepEqual([...context.getStudioSearchTerms("Constructor")], ["Constructor", "constructor alias"]);
  assert.deepEqual([...context.getStudioSearchTerms("__proto__")], ["__proto__", "prototype alias"]);
  context.applyStudioAliases([{ name: "Pixar", aliases: Array.from({ length: 100 }, (_, index) => `Alias ${index}`) }]);
  requests.length = 0;
  await context.resolveStudioIdsByName("Pixar");
  assert.equal(requests.length, 21, "legacy oversized alias lists must have bounded lookups");
  assert.ok(requests.includes("Alias 19"));
  assert.ok(!requests.includes("Alias 20"));
  const base = [{ Id: "base" }];
  const extra = [{ Id: "base" }, { Id: "extra" }];
  let renders = await checkTvModal(base, extra);
  assert.deepEqual(renders.map(render => render.ids), [["base"], ["base", "extra"]]);
  renders = await checkTvModal(base, [{ Id: "base" }]);
  assert.equal(renders.length, 1, "duplicate alias results must not cause another render");
  renders = await checkTvModal([], []);
  assert.equal(renders[0].text, "No TV shows found for this studio.");
  renders = await checkTvModal(Array.from({ length: 48 }, (_, index) => ({ Id: String(index) })), extra);
  assert.equal(renders.length, 1, "a full TV grid must not search for aliases");
  renders = await checkTvModal(base, extra, true);
  assert.equal(renders.length, 1, "a closed modal must not render late results");
  await checkEditor();
  console.log("Studio alias matching checks passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
