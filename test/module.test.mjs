// Structure of the module repository, checked without the core: names used by the UI templates
// and the translations must match the types, aspect and references of the sources.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repo = new URL("../", import.meta.url);
const readRepo = (p) => readFileSync(new URL(p, repo), "utf8");
const read = (p) => readRepo(`i3cm/${p}`);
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

test("sources are never frozen: both types carry @noFreeze", () => {
  assert.match(types, /@ns\("studio"\) @noFreeze\s+export class ModuleSource/);
  assert.match(types, /@ns\("studio"\) @noFreeze @hasContent\(\)\s+export class SourceFile/);
  assert.doesNotMatch(types, /@autoFreeze/);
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
  const wit = readRepo("ops/wit/module.wit");
  assert.match(wit, /^package i3cm:module@0\.6\.\d+;/m);
});

// The released version in ops/Cargo.toml is the newest version in CHANGELOG.md (a section
// "Unreleased" does not count), and every version there names the kernel it is built for.
test("the version matches the newest version in the changelog, and each version names its kernel", () => {
  const pkg = readRepo("ops/Cargo.toml").split(/^\[/m).find((t) => t.startsWith("package]"));
  const cargo = pkg && /^version\s*=\s*"([^"]+)"/m.exec(pkg)?.[1];
  assert.ok(cargo, "version in ops/Cargo.toml");
  const lock = /^name = "i3cm-studio"\nversion = "([^"]+)"/m.exec(readRepo("ops/Cargo.lock"))?.[1];
  assert.equal(lock, cargo, "ops/Cargo.lock");
  const sections = readRepo("CHANGELOG.md").split(/^## /m).slice(1)
    .map((s) => ({ head: s.split("\n", 1)[0].trim(), body: s }))
    .filter((s) => !/^\[?unreleased\]?$/i.test(s.head));
  assert.ok(sections.length > 0, "versions in CHANGELOG.md");
  const versions = sections.map((s) => /^\[?(\d+\.\d+\.\d+(?:-[\w.]+)?)\]?/.exec(s.head)?.[1]);
  for (const [i, v] of versions.entries()) assert.ok(v, `heading "${sections[i].head}"`);
  assert.equal(versions[0], cargo, "newest version in CHANGELOG.md");
  for (const s of sections) assert.match(s.body, /^Built for kernel \S/m, `kernel of ${s.head}`);
});

// ops/wit/module.wit is the kernel's wit/compat/module-0.6.6.wit from the line `package` on;
// before it stands only its header comment. The kernel checkout is .i3cm-kernel (where the CI puts
// it) or $I3CM_KERNEL; without one the test is skipped, except in the CI.
// A kernel named in $I3CM_KERNEL must hold the file; a wrong path fails instead of skipping.
const kernelSet = Boolean(process.env.I3CM_KERNEL);
const kernel = kernelSet ? pathToFileURL(`${resolve(process.env.I3CM_KERNEL)}/`) : new URL(".i3cm-kernel/", repo);
const compatWit = new URL("wit/compat/module-0.6.6.wit", kernel);
const inCi = Boolean(process.env.GITHUB_ACTIONS);
test("the module world is the kernel's copy, unchanged", { skip: !inCi && !kernelSet && !existsSync(compatWit) && "no kernel checkout" }, () => {
  const path = fileURLToPath(compatWit);
  assert.ok(existsSync(compatWit), `${path} is missing: set I3CM_KERNEL to a kernel checkout`);
  const fromPackage = (text, name) => {
    const at = text.search(/^package /m);
    assert.ok(at >= 0, `${name} has no line \`package\``);
    return { head: text.slice(0, at), rest: text.slice(at) };
  };
  const own = fromPackage(readRepo("ops/wit/module.wit"), "ops/wit/module.wit");
  assert.match(own.head, /^(\/\/.*\n|\s*\n)*$/, "only comments before `package` in ops/wit/module.wit");
  assert.equal(own.rest, fromPackage(readFileSync(compatWit, "utf8"), path).rest);
});

// No names of the people and agents behind the project, no identifiers of the internal workshop
// and no internal hosts in any file of this repository. The patterns are put together from parts
// so that this file does not match itself.
const skipDirs = new Set([".git", ".i3cm-kernel", "node_modules", "target", "dist"]);
const files = (dir, rel = "") => readdirSync(new URL(dir, repo), { withFileTypes: true }).flatMap((e) => {
  if (e.isDirectory()) return skipDirs.has(e.name) ? [] : files(`${dir}${e.name}/`, `${rel}${e.name}/`);
  return e.isFile() ? [`${rel}${e.name}`] : [];
});
test("the repository holds no internal names", () => {
  const w = (s) => new RegExp(`\\b${s}\\b`);
  const b = (...parts) => new RegExp(`\\b${parts.join("")}`); // word start, any ending
  const lit = (...parts) => new RegExp(parts.join("").replace(/[.]/g, "\\."));
  const patterns = [
    lit("Pe", "er "), b("DE", "C-"), b("SP", "EC-"), b("RE", "P-"), w("[K" + "OW]-\\d+"),
    lit("Koordi", "nator"), lit("Werk", "statt"), lit("base", "-erp"), w("J" + "SP"),
    w("Fa" + "ble"), w("Son" + "net"), w("Op" + "us"), lit("rust", "compile"), lit("docs", "pell"),
    lit("i3cm-", "solo"), lit("i3cm-", "business"), lit("192.", "168."), lit("a2", "a."),
  ];
  const all = files("");
  assert.ok(all.includes("README.md") && all.includes("test/module.test.mjs"), "repository files");
  const hits = [];
  for (const f of all) {
    const text = readRepo(f);
    if (text.includes("\0")) continue; // binary
    text.split("\n").forEach((line, i) => {
      for (const p of patterns) if (p.test(line)) hits.push(`${f}:${i + 1}: ${p}`);
    });
  }
  assert.deepEqual(hits, []);
});
