// Structure of the module repository, checked without the core: names used by the UI templates
// and the translations must match the types, aspect and references of the sources.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../i3cm/${p}`, import.meta.url), "utf8");
const moduleTs = read("module.ts");
const types = read("types/sources.ts");
const aspects = read("aspects/sources.ts");
const ui = read("ui/studio.html");
const ftl = { de: read("i18n/de.ftl"), en: read("i18n/en.ftl") };

const classes = [...types.matchAll(/export class (\w+)/g)].map((m) => `studio:${m[1]}`);
const keys = (text) => [...text.matchAll(/^([a-zA-Z][\w-]*)\s*=/gm)].map((m) => m[1]).sort();

test("the module is studio and only for development tenants", () => {
  assert.match(moduleTs, /export const module = \{ name: "studio", requires: \["base"\], developmentOnly: true \}/);
  assert.match(moduleTs, /rooms: string\[\] = \["studio"\]/);
});

test("types are ModuleSource and SourceFile", () => {
  assert.deepEqual(classes, ["studio:ModuleSource", "studio:SourceFile"]);
  assert.match(types, /@partOf module!: Ref<ModuleSource, "files", "0\.\.n">/);
});

test("profiles name only the module's types", () => {
  for (const t of moduleTs.matchAll(/"(studio:[A-Z]\w*)"/g)) assert.ok(classes.includes(t[1]), t[1]);
});

test("node templates match the aspect and its node types", () => {
  const aspect = /aspect\("(\w+)"/.exec(aspects)[1];
  const nodeTypes = [...aspects.matchAll(/"(studio:[A-Z]\w*)":\s*\{/g)].map((m) => m[1]);
  for (const m of ui.matchAll(/<template data-aspect="(\w+)" data-type="([\w:]+)">/g)) {
    assert.equal(m[1], aspect);
    assert.ok(nodeTypes.includes(m[2]), m[2]);
  }
});

test("the page uses the module's type, attribute and reference names", () => {
  const page = /<template data-page="studio"[^>]*>([\s\S]*?)<\/template>/.exec(ui)?.[1];
  assert.ok(page, "page template");
  const attr = (n) => new RegExp(`${n}="([^"]+)"`).exec(page)?.[1];
  assert.ok(classes.includes(attr("container-type")));
  assert.ok(classes.includes(attr("file-type")));
  assert.match(types, new RegExp(`\\b${attr("name-attr")}!: string`));
  assert.match(types, new RegExp(`\\b${attr("path-attr")}!: string`));
  assert.equal(attr("file-reference"), "studio:SourceFile.module");
  assert.equal(attr("file-end"), "files");
  assert.equal(attr("room"), "studio");
  assert.equal(attr("check"), "/v1/catalog/check");
});

test("German and English translate the same messages", () => {
  assert.deepEqual(keys(ftl.de), keys(ftl.en));
  for (const t of classes) {
    const local = t.split(":")[1];
    assert.ok(keys(ftl.en).includes(`studio-${local}-name`), local);
  }
  // labels: keys of attributes and columns, names of sub nodes and tabs
  const labels = new Set();
  for (const block of aspects.matchAll(/(attributes|columns): \{([^}]*)\}/g)) for (const k of block[2].matchAll(/(\w+):/g)) labels.add(k[1]);
  for (const block of aspects.matchAll(/(subNodes|tabs): \{ (\w+):/g)) labels.add(block[2]);
  assert.ok(labels.size > 0);
  for (const l of labels) assert.ok(keys(ftl.en).includes(`studio-sources--label-${l}`), l);
});

test("hooks name declared operations, and the module code dispatches every one", () => {
  const ops = [...moduleTs.matchAll(/\{ name: "(\w+)" \}/g)].map((m) => m[1]);
  assert.deepEqual(ops, ["checkPath", "checkUnique"]);
  for (const h of moduleTs.matchAll(/\{ type: "([\w:]+)", on: "(\w+)",[^}]*op: "(\w+)" \}/g)) {
    assert.ok(classes.includes(h[1]), h[1]);
    assert.ok(ops.includes(h[3]), h[3]);
  }
  const lib = readFileSync(new URL("../ops/src/lib.rs", import.meta.url), "utf8");
  const arms = [...lib.matchAll(/^\s*"(\w+)" =>/gm)].map((m) => m[1]);
  assert.deepEqual(arms.sort(), ops.slice().sort());
});

test("the module code is built against the kernel's module world", () => {
  const wit = readFileSync(new URL("../ops/wit/module.wit", import.meta.url), "utf8");
  assert.match(wit, /^package i3cm:module@0\.6\.\d+;/m);
});
