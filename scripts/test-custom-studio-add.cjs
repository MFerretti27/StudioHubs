// Run with: node scripts/test-custom-studio-add.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "../Web/configuration.html"), "utf8");
const start = html.indexOf("      function createCustomStudioActions(");
const end = html.indexOf('      addStudioBtn?.addEventListener("click", addStudio);', start);
assert.ok(start >= 0 && end > start);

class Element {
  constructor() {
    this.children = [];
    this.dataset = {};
    this.listeners = {};
    this.disabled = false;
    this.classList = { add() {}, remove() {} };
  }
  appendChild(child) { this.children.push(child); return child; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  setAttribute() {}
  focus() {}
  querySelectorAll() { return this.children.filter(child => child.className === "studiohubs-studio-item"); }
}

const list = new Element();
const addButton = new Element();
const saveButton = new Element();
const input = new Element();
const calls = [];
let response = { ok: true, json: async () => ({ ok: true }) };
let status = "";
const context = {
  document: { createElement: () => new Element() },
  studiosListEl: list,
  addStudioBtn: addButton,
  saveStudiosBtn: saveButton,
  newStudioNameEl: input,
  studiosLoaded: true,
  aliasesLoaded: true,
  saveAliasesBtn: new Element(),
  addAliasEntry: name => calls.push({ aliasName: name }),
  setStudiosStatus: message => { status = message; },
  headers: async () => ({ Authorization: "test" }),
  getApiFailureMessage: (_status, body) => body,
  fetch: async (url, options) => { calls.push({ url, options }); return response; },
  console
};
vm.createContext(context);
vm.runInContext(html.slice(start, end), context);

async function checkStudioSave() {
  const saveStart = html.indexOf("      async function saveStudios()");
  const saveEnd = html.indexOf('      saveStudiosBtn?.addEventListener("click", saveStudios);', saveStart);
  assert.ok(saveStart >= 0 && saveEnd > saveStart);
  const rows = [{ dataset: { studioName: "Removed Studio" } }];
  const requests = [];
  let saveStatus = "";
  const saveContext = {
    aliasesLoaded: false,
    studiosLoaded: true,
    saveStudiosBtn: new Element(),
    addStudioBtn: new Element(),
    saveAliasesBtn: new Element(),
    studiosListEl: { querySelectorAll: selector => selector === ".studiohubs-studio-item" ? [{
      dataset: { studioName: "Pixar" },
      querySelector: () => ({ checked: true })
    }] : [] },
    aliasListEl: { querySelectorAll: () => rows },
    removeAliasEntry: name => { rows.splice(rows.findIndex(row => row.dataset.studioName === name), 1); },
    setStudiosStatus: message => { saveStatus = message; },
    headers: async () => ({}),
    fetch: async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) });
      return { ok: true, json: async () => ({ ok: true, customStudios: [] }) };
    }
  };
  vm.createContext(saveContext);
  vm.runInContext(html.slice(saveStart, saveEnd), saveContext);
  await saveContext.saveStudios();
  assert.equal(requests.length, 0, "studio saves must wait for aliases");
  assert.match(saveStatus, /wait for aliases to load/i);
  assert.equal(rows.length, 1);

  saveContext.aliasesLoaded = true;
  await saveContext.saveStudios();
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /\/studios-manage$/);
  assert.deepEqual(requests[0].body, { customStudios: [], studioOrder: ["Pixar"], enabledStudios: ["Pixar"] });
  assert.equal(rows.length, 0, "removed studios must not retain alias editors");
  assert.match(saveStatus, /studios saved/i);
}

async function main() {
  const pending = new Element();
  pending.className = "studiohubs-studio-item";
  pending.dataset.studioName = "Pending edit";
  list.appendChild(pending);
  input.value = "  New   Studio  ";
  await context.addStudio();
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /\/custom-studio$/);
  assert.deepEqual(JSON.parse(calls[0].options.body), { name: "New Studio" });
  assert.equal(calls[1].aliasName, "New Studio");
  assert.equal(list.children[0], pending);
  const item = list.children[1];
  assert.equal(item.dataset.studioName, "New Studio");
  const groups = item.children[2].children[0].children;
  assert.equal(groups[0].children[1].children[1].disabled, false);
  assert.equal(groups[1].children[1].children[1].disabled, false);
  assert.match(status, /upload its image and video now/);
  assert.equal(saveButton.disabled, false);

  input.value = "Failed Studio";
  response = { ok: false, status: 400, text: async () => "Registration failed" };
  await context.addStudio();
  assert.equal(list.children.length, 2);
  assert.equal(input.value, "Failed Studio");
  assert.match(status, /Registration failed/);
  assert.equal(addButton.disabled, false);
  assert.equal(saveButton.disabled, false);
  await checkStudioSave();
  console.log("Custom studio registration checks passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
