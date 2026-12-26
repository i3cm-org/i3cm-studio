// Component tests of <studio-workbench> with the frame's minimal DOM, its fake api and its three
// components (no browser):
//   I3CM_FRAME_UI=<kernel>/ui node --experimental-strip-types --import ./test/ui/frame-hook.mjs --test test/ui/*.test.mjs
// Skipped without I3CM_FRAME_UI; in the CI that is an error. Drawing, focus and keyboard are
// checked in the browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { skip, testing, text } from "./dom.mjs";

test("the component tests run in the CI", () => {
  if (process.env.GITHUB_ACTIONS) assert.ok(process.env.I3CM_FRAME_UI, "I3CM_FRAME_UI must name the kernel's ui/ directory in the CI");
});

const mod = testing ? await import("../../i3cm/ui/studio.ts") : null;
const { fakeApi, settle } = testing ?? {};

const ids = (from, n) => Array.from({ length: n }, (_, i) => ({ id: `o${String(from + i).padStart(4, "0")}`, displayName: `n${from + i}` }));
const LIST = "GET /v1/types/studio%3AModuleSource/objects?limit=500";

/** Routes of one module `m` named `name` with its files (`{id, path, text}`) and the rooms of its object. */
function moduleRoutes({ id = "m", name = "lend", files = [], rooms = ["r-studio"] } = {}) {
  const r = {
    [LIST]: { body: [{ id, displayName: name }] },
    [`GET /v1/objects/${id}`]: { body: { id, rooms, room: rooms[0] ?? null, parts: [{ type: "studio:ModuleSource", attributes: { name } }] } },
    [`GET /v1/objects/${id}/ends/files?limit=500`]: { body: files.map((f) => ({ id: f.id, displayName: f.path })) },
    [`GET /v1/objects/${id}/ends/files?limit=500&offset=500`]: { body: [] },
    "GET /v1/catalog": { body: { modules: [], types: [], references: [] } },
  };
  for (const f of files) {
    r[`GET /v1/objects/${f.id}`] = { body: { id: f.id, parts: [{ type: "studio:SourceFile", attributes: { path: f.path } }] } };
    r[`GET /v1/objects/${f.id}/content`] = { body: f.text };
  }
  return r;
}

const CATALOG = {
  modules: [
    { name: "lend", requires: ["base"], rooms: ["lend"], profiles: [{ name: "lend:clerk" }], aspects: [{ name: "lend:loans" }],
      operations: [{ name: "remind" }], hooks: [{ type: "lend:Loan", on: "create", phase: "before", op: "remind" }] },
    { name: "base", requires: [], operations: [] },
  ],
  types: [{ name: "lend:Loan", ns: "lend", attributes: [] }],
  references: [],
};

/** A connected workbench with the given routes, after it loaded. */
async function open(routes, { check = () => ({ body: { catalog: CATALOG, issues: [], positions: {} } }) } = {}) {
  const { translator } = await import("@i3cm/ui");
  const api = fakeApi({ ...routes, "POST /v1/catalog/check": check });
  const wb = document.connect(document.createElement("studio-workbench"));
  wb.busyDelay = 5;
  Object.assign(wb, { api, context: null, lang: "en", theme: "light", t: translator({}, "en") });
  for (let i = 0; i < 10; i++) await settle();
  return { wb, api };
}
const orders = (api) => api.calls.filter((c) => c.method === "POST" && c.path === "/v1/orders");
const UPLOAD = "POST /upload/t1?single=1&mediaType=text%2Fplain";
const uploadsOf = (api) => api.calls.filter((c) => c.method === "POST" && c.path.startsWith("/upload/"));
const releasesOf = (api) => api.calls.filter((c) => c.path === "/v1/tickets/release").map((c) => c.body.ticket);
/** The server's upload: a token, then one pickup ticket per file (tk_1, tk_2, …); `texts` collects what was sent. */
function uploadRoutes(texts = []) {
  return {
    "POST /v1/upload-tokens": { body: { token: "ut", url: "https://example.org/upload/t1", expires: "x", maxPartSize: 1, maxSize: 1 } },
    [UPLOAD]: async ({ headers, body }) => {
      assert.equal(headers.Authorization, "Upload ut");
      texts.push(await body.text());
      return { body: { sha256: "0".repeat(64), size: 1, ticket: `tk_${texts.length}` } };
    },
    "POST /v1/tickets/release": { body: { released: true } },
  };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const FILES = [
  { id: "f1", path: "module.ts", text: 'export const module = { name: "lend", requires: ["base"] };\n' },
  { id: "f2", path: "types/loan.ts", text: 'export class Loan {}\n' },
];

test("the module defines <studio-workbench> in its own namespace", { skip }, () => {
  assert.equal(customElements.get("studio-workbench"), mod.StudioWorkbench);
  assert.equal(mod.NAMES.container, "studio:ModuleSource");
});

test("lists are read page by page: by key for objects, by offset for reference ends", { skip }, async () => {
  const objects = ids(0, 1100);
  const wb = new mod.StudioWorkbench();
  wb.api = fakeApi({
    [LIST]: { body: objects.slice(0, 500) },
    [`${LIST}&after=o0499`]: { body: objects.slice(500, 1000) },
    [`${LIST}&after=o0999`]: { body: objects.slice(1000) },
    // the server leaves out ends the caller cannot read: a short page is not the last one
    "GET /v1/objects/m/ends/files?limit=500": { body: objects.slice(0, 499) },
    "GET /v1/objects/m/ends/files?limit=500&offset=500": { body: objects.slice(500, 520) },
    "GET /v1/objects/m/ends/files?limit=500&offset=1000": { body: [] },
  });
  const all = await wb.all("/v1/types/studio%3AModuleSource/objects", (page) => `after=${page[page.length - 1].id}`);
  assert.equal(all.length, 1100);
  assert.equal(all[1099].id, "o1099");
  const ends = await wb.all("/v1/objects/m/ends/files", (_, pages) => `offset=${pages * 500}`, { byOffset: true });
  assert.equal(ends.length, 519);
  assert.equal(wb.api.calls.length, 6);
});

test("paging stops when a server ignores the cursor, and keeps each id once", { skip }, async () => {
  const wb = new mod.StudioWorkbench();
  const same = ids(0, 500);
  wb.api = fakeApi({ "GET /v1/x?limit=500": { body: same }, "GET /v1/x?limit=500&offset=500": { body: same } });
  const got = await wb.all("/v1/x", (_, pages) => `offset=${pages * 500}`, { byOffset: true });
  assert.equal(got.length, 500);
  assert.equal(wb.api.calls.length, 2);
  let n = 0;
  wb.api = async () => ({ json: async () => [{ id: `n${n++}` }] });
  await assert.rejects(wb.all("/v1/y", (_, pages) => `offset=${pages}`, { size: 1, byOffset: true }), /more than 500 pages/);
});

test("opening a module loads its files, checks them and shows packages with operations and hooks", { skip }, async () => {
  const { wb, api } = await open(moduleRoutes({ files: FILES }));
  assert.deepEqual(wb.files.map((f) => f.path), ["module.ts", "types/loan.ts"]);
  assert.equal(wb.current.path, "module.ts");
  assert.equal(wb.editor.value, FILES[0].text);
  const check = api.calls.find((c) => c.path === "/v1/catalog/check");
  assert.deepEqual(check.body, { modules: [{ name: "lend", files: FILES.map((f) => ({ path: f.path, text: f.text })) }] });
  const shown = text(wb.packagesBox);
  for (const s of ["lend", "Types", "Loan", "Operations", "remind", "Hooks", "before create lend:Loan → remind", "Aspects", "Profiles"]) assert.ok(shown.includes(s), s);
  // the module being edited comes first and is open
  assert.equal(wb.packagesBox.children[0].getAttribute("open"), "");
});

test("saving uploads every changed file and attaches the tickets in one order", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  wb.editor.value = "changed module";
  wb.files[1].text = "changed type";
  const texts = [];
  wb.api = fakeApi({ ...uploadRoutes(texts), "POST /v1/orders": { body: { created: {} } } });
  await wb.save();
  assert.deepEqual(texts, ["changed module", "changed type"]);
  const sent = orders(wb.api);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].body.ops.map((o) => [o.op, o.id, o.filename, o.ticket]), [["content", "f1", "module.ts", "tk_1"], ["content", "f2", "loan.ts", "tk_2"]]);
  assert.ok(sent[0].body.ops.every((o) => !("base64" in o)), "no content inline");
  assert.ok(sent[0].headers["Idempotency-Key"]);
  assert.deepEqual(wb.dirtyFiles(), []);
  assert.equal(wb.state.textContent, "Saved 2 file(s).");
});

test("a new module gets a checked name, the room studio and a first module.ts", { skip }, async () => {
  const created = { m2: false };
  const texts = [];
  const routes = {
    ...moduleRoutes({ files: FILES }),
    ...uploadRoutes(texts),
    "GET /v1/rooms": { body: { root: "r-root", studio: "r-studio" } },
    "POST /v1/orders": ({ body }) => {
      if (body.ops[0].ref === "m") { created.m2 = true; return { body: { created: { m: "m2" } } }; }
      return { body: { created: { f: "f9" } } };
    },
    ...Object.fromEntries(Object.entries(moduleRoutes({ id: "m2", name: "loans", files: [] })).filter(([k]) => k !== LIST)),
  };
  const { wb, api } = await open(routes);
  wb.ask = () => "1x";
  await wb.newModule();
  assert.equal(orders(api).length, 0);
  assert.match(wb.state.textContent, /^1x: a module name starts with a letter/);
  wb.ask = () => "loans";
  await wb.newModule();
  for (let i = 0; i < 5; i++) await settle();
  const sent = orders(api);
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[0].body.ops, [{ op: "create", ref: "m", room: "r-studio", types: { "studio:ModuleSource": { name: "loans" } } }]);
  const [create, link, content] = sent[1].body.ops;
  assert.deepEqual(create, { op: "create", ref: "f", room: "r-studio", types: { "studio:SourceFile": { path: "module.ts" } } });
  assert.deepEqual(link, { op: "link", reference: "studio:SourceFile.module", from: "f", to: "m2" });
  assert.deepEqual(content, { op: "content", id: "f", mediaType: "text/plain", filename: "module.ts", ticket: "tk_1" });
  assert.match(texts[0], /name: "loans"/);
  assert.equal(wb.container.id, "m2");
  assert.deepEqual(wb.select.choices.map((c) => c.label), ["lend", "loans"]);
  assert.ok(wb.files.some((f) => f.path === "module.ts" && f.id === "f9"));
});

test("with unsaved changes a new module is created only after the user agrees to discard them", { skip }, async () => {
  const routes = {
    ...moduleRoutes({ files: FILES }),
    ...uploadRoutes(),
    "GET /v1/rooms": { body: { root: "r-root", studio: "r-studio" } },
    "POST /v1/orders": ({ body }) => ({ body: { created: body.ops[0].ref === "m" ? { m: "m2" } : { f: "f9" } } }),
    ...Object.fromEntries(Object.entries(moduleRoutes({ id: "m2", name: "loans", files: [] })).filter(([k]) => k !== LIST)),
  };
  const { wb, api } = await open(routes);
  wb.editor.value = "changed";
  assert.equal(wb.dirtyFiles().length, 1);
  let asked = 0;
  wb.ask = () => { asked++; return "loans"; };
  wb.confirmed = () => false;
  await wb.newModule();
  assert.equal(orders(api).length, 0);
  assert.equal(asked, 0, "the name is asked only after the user agreed to discard");
  assert.equal(wb.container.id, "m");
  wb.confirmed = () => true;
  await wb.newModule();
  for (let i = 0; i < 5; i++) await settle();
  assert.equal(asked, 1);
  assert.equal(orders(api)[0].body.ops[0].types["studio:ModuleSource"].name, "loans");
  assert.equal(wb.container.id, "m2");
  assert.equal(wb.dirtyFiles().length, 0);
});

test("without the room studio no module is created", { skip }, async () => {
  const { wb, api } = await open({ ...moduleRoutes({ files: FILES }), "GET /v1/rooms": { body: { root: "r-root" } } });
  wb.ask = () => "loans";
  await wb.newModule();
  assert.equal(orders(api).length, 0);
  assert.match(wb.state.textContent, /room studio is not readable/);
});

test("a new file lies in the first room the module names", { skip }, async () => {
  const routes = { ...moduleRoutes({ files: FILES, rooms: ["r-two", "r-studio"] }), ...uploadRoutes(), "POST /v1/orders": { body: { created: { f: "f3" } } } };
  const { wb, api } = await open(routes);
  wb.setMode("aspect");
  wb.ask = (_, value) => { assert.equal(value, "aspects/new.ts"); return "aspects/loans.ts"; };
  await wb.newFile();
  const sent = orders(api);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].body.ops[0].room, "r-two");
  assert.equal(wb.current.path, "aspects/loans.ts");
  // paths outside the module and existing paths are refused before any order
  for (const bad of ["../x.ts", "/a.ts", ".hidden", "module.ts"]) { wb.ask = () => bad; await wb.newFile(); }
  assert.equal(orders(api).length, 1);
  assert.match(wb.state.textContent, /module\.ts exists\./);
});

test("a module that names no readable room gets no new file", { skip }, async () => {
  const { wb, api } = await open({ ...moduleRoutes({ files: FILES, rooms: [] }), ...uploadRoutes(), "POST /v1/orders": { body: { created: { f: "f3" } } } });
  assert.equal(wb.container.room, null);
  wb.ask = () => "types/new.ts";
  await wb.newFile();
  assert.equal(orders(api).length, 0);
  assert.equal(uploadsOf(api).length, 0);
  assert.equal(wb.state.textContent, "The module names no room you may read: no file was created in it.");
  assert.equal(wb.files.length, 2);
});

for (const [errorId, words] of [["lock.held", "locked by someone else"], ["object.frozen", "frozen"]]) {
  test(`${errorId} on saving names the file, changes nothing and gives the ticket up`, { skip }, async () => {
    const { wb } = await open(moduleRoutes({ files: FILES }));
    wb.files[1].text = "changed type";
    wb.api = fakeApi({ ...uploadRoutes(), "POST /v1/orders": { status: 409, body: { error_id: errorId, description: errorId, params: { id: "f2" } } } });
    await wb.save();
    await settle();
    assert.deepEqual(releasesOf(wb.api), ["tk_1"]);
    assert.ok(wb.state.textContent.startsWith("types/loan.ts: "), wb.state.textContent);
    assert.ok(wb.state.textContent.includes(words), wb.state.textContent);
    assert.ok(wb.state.textContent.endsWith("nothing was changed."));
    assert.equal(wb.files[1].saved, FILES[1].text);
    assert.deepEqual(wb.dirtyFiles().map((f) => f.path), ["types/loan.ts"]);
  });
}

test("the picker lists the modules by name and opens the first", { skip }, async () => {
  const { wb } = await open({ ...moduleRoutes({ files: FILES }), [LIST]: { body: [{ id: "a", displayName: "zoo" }, { id: "m", displayName: "lend" }] } });
  assert.deepEqual(wb.select.choices.map((c) => c.label), ["lend", "zoo"]);
  assert.equal(wb.container.id, "m");
  // a new module takes its place in the order
  wb.api = fakeApi({ ...uploadRoutes(), "GET /v1/rooms": { body: { studio: "r-studio" } }, "POST /v1/orders": { body: { created: { m: "b" } } } });
  wb.ask = () => "mine";
  await wb.newModule();
  assert.deepEqual(wb.select.choices.map((c) => c.label), ["lend", "mine", "zoo"]);
});

test("the search field of the pickers speaks the module's texts; leaving the page closes them", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  wb.t = (key, args) => (args?.n ? `[${key} ${args.n}]` : `[${key}]`);
  const { slot } = wb.fileSelect;
  const count = async (text) => { slot.value = text; await settle(); return slot.count.textContent; };
  wb.fileSelect.show();
  // the keys are the frame's English texts: a new wording there must be followed here
  assert.equal(await count("nothing"), "[studio-wb-no-hits]");
  assert.equal(await count("loan"), "[studio-wb-hit]");
  assert.equal(await count("ts"), "[studio-wb-hits 2]");
  assert.equal(slot.t("Search…"), "[studio-wb-search]");
  wb.disconnectedCallback();
  assert.equal(wb.fileSelect.open, false);
});

test("a lock on the module names the module on saving, though the server also names the file", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  wb.files[1].text = "changed type";
  const held = { status: 409, body: { error_id: "lock.held", description: "locked", params: { id: "m", part: "f2", holder: "u2" } } };
  wb.api = fakeApi({ ...uploadRoutes(), "POST /v1/orders": held });
  await wb.save();
  await settle();
  assert.equal(wb.state.textContent, "Module lend: locked by someone else (lock.held); nothing was changed.");
  assert.deepEqual(wb.dirtyFiles().map((f) => f.path), ["types/loan.ts"]);
});

test("a lock on the module names the module on a new file and gives the ticket up", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  const held = { status: 409, body: { error_id: "lock.held", description: "locked", params: { id: "m", holder: "u2" } } };
  wb.api = fakeApi({ ...uploadRoutes(), "POST /v1/orders": held });
  wb.ask = () => "types/new.ts";
  await wb.newFile();
  await settle();
  assert.equal(wb.state.textContent, "Module lend: locked by someone else (lock.held); nothing was changed.");
  assert.deepEqual(releasesOf(wb.api), ["tk_1"]);
  assert.equal(wb.files.length, 2);
});

test("a lock on something the workbench does not know keeps the server's message on a new file", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  wb.api = fakeApi({ ...uploadRoutes(), "POST /v1/orders": { status: 409, body: { error_id: "lock.held", description: "the object is locked", params: { id: "x" } } } });
  wb.ask = () => "types/new.ts";
  await wb.newFile();
  assert.match(wb.state.textContent, /the object is locked/);
  assert.equal(wb.files.length, 2);
});

test("a successful delete clears the message of a refused one", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  wb.confirmed = () => true;
  wb.state.textContent = "live references point at what the order deletes";
  wb.checkAvailable = false;
  wb.api = fakeApi({ "POST /v1/orders": { body: { created: {} } } });
  await wb.deleteFile();
  assert.equal(wb.state.textContent, "");
  assert.equal(wb.files.length, 1);
});

test("lock.held on deleting names the file and keeps it", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  wb.confirmed = () => true;
  wb.api = fakeApi({ "POST /v1/orders": { status: 409, body: { error_id: "lock.held", description: "locked", params: {} } } });
  await wb.deleteFile();
  assert.equal(wb.state.textContent, "module.ts: locked by someone else (lock.held); nothing was changed.");
  assert.equal(wb.files.length, 2);
});

test("a lock on the module names the module on deleting", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  wb.confirmed = () => true;
  wb.api = fakeApi({ "POST /v1/orders": { status: 409, body: { error_id: "lock.held", description: "locked", params: { id: "m", part: "f1" } } } });
  await wb.deleteFile();
  assert.equal(wb.state.textContent, "Module lend: locked by someone else (lock.held); nothing was changed.");
  assert.equal(wb.files.length, 2);
});

test("a busy check keeps the last issues, says so and tries again at most three times", { skip }, async () => {
  let busy = false;
  let calls = 0;
  const issue = { severity: "error", source: "typecat", error_id: "typecat.x", description: "bad", file: "lend:i3cm/types/loan.ts", line: 1 };
  const check = () => {
    calls++;
    if (busy) return { status: 429, body: { error_id: "check.busy", description: "busy", params: { scope: "tenant" } } };
    return { body: { catalog: CATALOG, issues: busy === false && calls === 1 ? [issue] : [], positions: {} } };
  };
  const { wb } = await open(moduleRoutes({ files: FILES }), { check });
  assert.equal(calls, 1);
  assert.equal(wb.issues.issues.length, 1);
  busy = true;
  await wb.check();
  assert.equal(wb.issues.issues.length, 1, "the last issues stay");
  assert.equal(wb.issues.issues[0].description, "bad");
  assert.match(wb.hint.textContent, /busy/);
  await wait(100);
  assert.equal(calls, 1 + 1 + 3, "three retries, then it waits for the next change");
  assert.match(wb.hint.textContent, /busy/);
  assert.equal(wb.issues.issues.length, 1);
  // the next change checks again
  busy = false;
  await wb.check();
  assert.equal(wb.hint.textContent, "");
  assert.deepEqual(wb.issues.issues, []);
});

test("a change during the retries starts over and drops the waiting retry", { skip }, async () => {
  let n = 0;
  const check = () => (++n === 2 ? { status: 429, body: { error_id: "check.busy", params: {} } } : { body: { catalog: CATALOG, issues: [], positions: {} } });
  const { wb } = await open(moduleRoutes({ files: FILES }), { check });
  wb.busyDelay = 30;
  await wb.check();
  assert.match(wb.hint.textContent, /busy/);
  await wb.check();
  assert.equal(wb.hint.textContent, "");
  await wait(80);
  assert.equal(n, 3, "the retry of the older check did not run");
});

test("removed from the document, the workbench drops its pending check, its retry and its page-leave question", { skip }, async () => {
  const hooked = new Set();
  globalThis.window = { addEventListener: (k) => hooked.add(k), removeEventListener: (k) => hooked.delete(k) };
  try {
    let n = 0;
    const check = () => (++n === 2 ? { status: 429, body: { error_id: "check.busy", params: {} } } : { body: { catalog: CATALOG, issues: [], positions: {} } });
    const { wb } = await open(moduleRoutes({ files: FILES }), { check });
    assert.ok(hooked.has("beforeunload"));
    wb.busyDelay = 30;
    await wb.check();
    assert.match(wb.hint.textContent, /busy/);
    wb.editor.value = "changed";
    wb.bufferChanged();
    wb.isConnected = false;
    wb.disconnectedCallback();
    assert.ok(!hooked.has("beforeunload"));
    await wb.check();
    assert.equal(n, 2, "a removed workbench sends no check");
    await wait(600);
    assert.equal(n, 2, "neither the waiting retry nor the debounced check ran");
    document.connect(wb);
    for (let i = 0; i < 5; i++) await settle();
    assert.ok(hooked.has("beforeunload"));
    assert.equal(n, 3, "put back, it checks again");
    assert.equal(wb.dirtyFiles().length, 1, "its unsaved state stays");
  } finally { delete globalThis.window; }
});

for (const status of [404, 405]) {
  test(`a check route answering ${status} shows that the check is not available`, { skip }, async () => {
    const { wb, api } = await open(moduleRoutes({ files: FILES }), { check: () => ({ status, body: { error_id: "route.unknown" } }) });
    assert.equal(wb.checkAvailable, false);
    assert.match(wb.hint.textContent, /source check is not available/);
    assert.match(text(wb.issues), /source check is not available/);
    assert.ok(api.calls.some((c) => c.path === "/v1/catalog"), "the installed catalog is shown");
    const before = api.calls.length;
    await wb.check();
    assert.equal(api.calls.filter((c) => c.path === "/v1/catalog/check").length, 1, "not asked again");
    assert.ok(api.calls.length >= before);
  });
}

test("without modules the workbench says how to start", { skip }, async () => {
  const { wb } = await open({ [LIST]: { body: [] }, "GET /v1/catalog": { body: { modules: [], types: [], references: [] } } });
  assert.equal(wb.state.textContent, "No module yet: create one with New module.");
  assert.equal(wb.container, null);
});

test("a large file is uploaded like any other: no size limit of the workbench", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  const big = "x".repeat(2 * 1024 * 1024);
  wb.files[1].text = big;
  const texts = [];
  wb.api = fakeApi({ ...uploadRoutes(texts), "POST /v1/orders": { body: { created: {} } } });
  await wb.save();
  assert.equal(texts[0].length, big.length);
  assert.equal(wb.state.textContent, "Saved 1 file(s).");
});

test("a failed upload sends no order, keeps the changes and gives up the tickets it got", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  wb.editor.value = "changed module";
  wb.files[1].text = "changed type";
  let n = 0;
  wb.api = fakeApi({ ...uploadRoutes(), [UPLOAD]: () => (++n === 1 ? { body: { ticket: "tk_a" } } : { status: 507, body: { error_id: "upload.staging_full", description: "staging full" } }) });
  await wb.save();
  await settle();
  assert.equal(orders(wb.api).length, 0);
  assert.match(wb.state.textContent, /staging full/);
  assert.deepEqual(wb.dirtyFiles().map((f) => f.path), ["module.ts", "types/loan.ts"]);
  assert.deepEqual(releasesOf(wb.api), ["tk_a"]);
});

test("a file without content yet opens empty", { skip }, async () => {
  const routes = moduleRoutes({ files: FILES });
  routes["GET /v1/objects/f2/content"] = { status: 404, body: { error_id: "content.none", description: "the object has no content" } };
  const { wb } = await open(routes);
  assert.equal(wb.files.find((f) => f.id === "f2").text, "");
  assert.equal(wb.state.textContent, "");
});

test("a content that cannot be read is never shown as an empty file: the module before stays open", { skip }, async () => {
  const two = moduleRoutes({ id: "m2", name: "loans", files: [{ id: "g1", path: "module.ts", text: "x" }] });
  two["GET /v1/objects/g1/content"] = { status: 500, body: { error_id: "internal", description: "store unavailable" } };
  const { wb } = await open({ ...moduleRoutes({ files: FILES }), ...Object.fromEntries(Object.entries(two).filter(([k]) => k !== LIST)) });
  await assert.rejects(wb.open("m2"), /store unavailable/);
  assert.equal(wb.container.id, "m");
  assert.equal(wb.select.value, "m");
  assert.deepEqual(wb.files.map((f) => f.path), ["module.ts", "types/loan.ts"]);
  assert.equal(wb.editor.value, FILES[0].text);
});

test("a module switch that fails keeps the picker on the module still open", { skip }, async () => {
  const { wb } = await open(moduleRoutes({ files: FILES }));
  wb.select.value = "gone";
  await assert.rejects(wb.open("gone"));
  assert.equal(wb.select.value, "m");
  assert.equal(wb.container.id, "m");
  // a new file still goes to the module that is open
  assert.equal(wb.files.length, 2);
});
