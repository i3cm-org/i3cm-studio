// Structure of the module repository, checked without the core: names used by the UI templates
// and the translations must match the types, aspect and references of the sources.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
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

test("the module is studio, active by itself in development tenants only, for kernel 0.13.0-alpha.5 and later", () => {
  assert.match(moduleTs, /export const module = \{ name: "studio", requires: \["base"\], mandatory: "development", developmentOnly: true, minKernel: "0\.13\.0-alpha\.5" \}/);
  // never `mandatory: true`: that would make the studio active in every tenant
  assert.doesNotMatch(moduleTs, /mandatory:\s*true/);
  assert.match(moduleTs, /rooms: string\[\] = \["studio"\]/);
});

test("the page main is declared for holders of a profile of the studio, with its title in both languages", () => {
  assert.match(moduleTs, /\{ name: "main", level: "work", title: "Studio", titleKey: "studio-page-main", icon: "studio\.svg", requires: \{ profiles: \["studio:viewer"\] \} \}/);
  assert.equal([...moduleTs.matchAll(/\bname: "(\w+)", level:/g)].length, 1, "one page");
  for (const lang of ["de", "en"]) assert.match(ftl[lang], /^studio-page-main = \S/m, lang);
  assert.match(ui, /<template data-page="studio" data-name="main" data-title="Studio" data-title-key="studio-page-main">/);
});

test("the module has a start color and three icons: one for the page, two given in the aspect and weighted at the types", () => {
  assert.match(moduleTs, /export const color: ColorDef = \{ start: \d+ \};/);
  const icons = readdirSync(new URL("i3cm/ui/icons/", repo)).sort();
  assert.deepEqual(icons, ["module-source.svg", "source-file.svg", "studio.svg"]);
  assert.match(aspects, /icons: \{ "studio:ModuleSource": "module-source\.svg", "studio:SourceFile": "source-file\.svg" \}/);
  assert.match(types, /@iconWeight\(100\)\s+export class ModuleSource/);
  assert.match(types, /@iconWeight\(50\) @hasContent\(\)\s+export class SourceFile/);
  // the frame gives the colour: only currentColor and none in the icons
  for (const f of icons) {
    const svg = read(`ui/icons/${f}`);
    for (const m of svg.matchAll(/\b(fill|stroke|stop-color|color)="([^"]*)"/g)) assert.ok(["currentColor", "none"].includes(m[2]), `${f}: ${m[0]}`);
  }
});

test("types are ModuleSource and SourceFile", () => {
  assert.deepEqual(classes, ["studio:ModuleSource", "studio:SourceFile"]);
  assert.match(types, /@partOf module!: Ref<ModuleSource, "files", "0\.\.n">/);
});

test("sources are never frozen and never cloned: both types carry @noFreeze and @notClonable", () => {
  assert.match(types, /@ns\("studio"\) @noFreeze @notClonable @iconWeight\(100\)\s+export class ModuleSource/);
  assert.match(types, /@ns\("studio"\) @noFreeze @notClonable @iconWeight\(50\) @hasContent\(\)\s+export class SourceFile/);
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

test("the page shows the workbench, and the workbench uses the module's type, attribute and reference names", () => {
  const page = /<template data-page="studio"[^>]*>([\s\S]*?)<\/template>/.exec(ui)?.[1];
  assert.ok(page, "page template");
  assert.equal(page.trim(), "<studio-workbench></studio-workbench>");
  const code = read("ui/studio.ts");
  assert.match(code, /customElements\.define\("studio-workbench", StudioWorkbench\)/);
  const names = /export const NAMES = \{([\s\S]*?)\} as const;/.exec(code)?.[1];
  assert.ok(names, "NAMES in ui/studio.ts");
  const name = (k) => new RegExp(`\\b${k}: "([^"]+)"`).exec(names)?.[1];
  assert.equal(name("container"), "studio:ModuleSource");
  assert.equal(name("file"), "studio:SourceFile");
  assert.ok(classes.includes(name("container")) && classes.includes(name("file")));
  assert.match(types, new RegExp(`\\b${name("nameAttr")}!: string`));
  assert.match(types, new RegExp(`\\b${name("pathAttr")}!: string`));
  assert.match(types, new RegExp(`@partOf ${name("reference").split(".")[1]}!: Ref<ModuleSource, "${name("fileEnd")}"`));
  assert.equal(name("reference").split(".")[0], name("file"));
  assert.match(moduleTs, new RegExp(`rooms: string\\[\\] = \\["${name("room")}"\\]`));
  assert.equal(name("check"), "/v1/catalog/check");
  // browser code imports "@i3cm/ui" and its own files only
  for (const f of ["ui/studio.ts", "ui/sources.ts", "ui/picker.ts"])
    for (const m of read(f).matchAll(/^\s*(?:import|export)\b[^;]*?\bfrom\s+"([^"]+)"/gm)) assert.ok(m[1] === "@i3cm/ui" || /^\.\/[\w-]+\.ts$/.test(m[1]), `${f}: ${m[1]}`);
});

test("the workbench's texts exist in both languages, the English ones as in the code", () => {
  const code = read("ui/studio.ts");
  const block = code.slice(code.indexOf("const EN: Record<string, string> = {"), code.indexOf("\n};", code.indexOf("const EN")));
  const en = new Map([...block.matchAll(/^\s*"(studio-wb-[\w-]+)": "((?:[^"\\]|\\.)*)",$/gm)].map((m) => [m[1], m[2].replace(/\\"/g, '"')]));
  assert.ok(en.size > 20);
  const used = [...code.matchAll(/\b(?:tx|button)\("(studio-wb-[\w-]+)"/g)].map((m) => m[1]);
  for (const k of used) assert.ok(en.has(k), `no English text for ${k}`);
  const ftlValue = (lang, k) => new RegExp(`^${k} = (.*)$`, "m").exec(ftl[lang])?.[1];
  for (const [k, v] of en) {
    for (const lang of ["de", "en"]) assert.ok(ftlValue(lang, k), `${lang}: ${k}`);
    assert.equal(ftlValue("en", k), v, k);
  }
});

test("German and English translate the same messages", () => {
  assert.deepEqual(keys(ftl.de), keys(ftl.en));
  for (const t of classes) {
    const local = t.split(":")[1];
    assert.ok(keys(ftl.en).includes(`studio-${local}-name`), local);
  }
  // labels: keys of attributes and columns, names of sub nodes and tabs
  const labels = new Set(["_name"]); // the title of the aspect
  for (const block of aspects.matchAll(/(attributes|columns): \{([^}]*)\}/g)) for (const k of block[2].matchAll(/(\w+):/g)) labels.add(k[1]);
  for (const block of aspects.matchAll(/(subNodes|tabs): \{ (\w+):/g)) labels.add(block[2]);
  assert.ok(labels.size > 0);
  for (const l of labels) assert.ok(keys(ftl.en).includes(`studio-sources--label-${l}`), l);
});

test("hooks name declared operations, and the module code dispatches every one", () => {
  const declared = /operations: OperationDef\[\] = \[([^\]]*)\]/.exec(moduleTs)[1];
  const ops = [...declared.matchAll(/\bname: "(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(ops, ["checkPath", "checkUnique"]);
  const hooks = [...moduleTs.matchAll(/\{ type: "([\w:]+)", (?:on|phase): [^}]*op: "(\w+)" \}/g)];
  assert.equal(hooks.length, 3);
  for (const h of hooks) {
    assert.ok(classes.includes(h[1]), h[1]);
    assert.ok(ops.includes(h[2]), h[2]);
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

// The kernel's typecat (from the same checkout, with its npm packages installed) builds the
// module's catalog part, checks the browser code and the icons, and refuses what it must refuse.
// Skipped without a kernel checkout or without its typecat packages, except in the CI.
const typecatDir = new URL("tools/typecat/", kernel);
const typecatReady = existsSync(new URL("node_modules/typescript/", typecatDir));
const typecatSkip = !inCi && !typecatReady && "no kernel checkout with typecat installed (npm ci in tools/typecat)";
const typecat = async (file) => import(new URL(file, typecatDir).href);
const repoPath = fileURLToPath(repo);
const kernelTypes = fileURLToPath(new URL("types/", kernel));

test("the catalog names the page, color, icons, icon weights and the development-only activation", { skip: typecatSkip }, async () => {
  const { buildCatalog } = await typecat("typecat.mjs");
  const issues = [];
  const cat = buildCatalog(kernelTypes, { modules: [repoPath], issues });
  assert.deepEqual(issues.filter((i) => i.severity === "error"), []);
  const own = issues.filter((i) => /"studio[:"]/.test(JSON.stringify(i.params ?? {})));
  assert.deepEqual([...new Set(own.map((i) => i.error_id))], ["partOf.rights_widened"], "the only warning on the studio");
  const m = cat.modules.find((x) => x.name === "studio");
  // exactly the word: a typecat that turned it into true would make the studio active in every tenant
  assert.equal(m.mandatory, "development");
  assert.equal(m.developmentOnly, true);
  assert.equal(m.minKernel, "0.13.0-alpha.5");
  // one run per transaction, reading as the carrier, whose profile is not offered for people
  assert.deepEqual(m.carriers.map((c) => c.profiles.map((p) => p.replace(/^studio:/, ""))), [["checker"]]);
  const checker = m.profiles.find((p) => p.name === "studio:checker");
  assert.equal(checker.assign, "account");
  assert.deepEqual(checker.rights.map((r) => [r.sign, r.art, r.types, r.room]), [["+", ["read"], ["studio:ModuleSource", "studio:SourceFile"], "root"]]);
  assert.ok(m.operations.every((o) => o.hookOnly === true), "only hooks run the operations");
  const unique = m.hooks.filter((h) => h.op.endsWith("checkUnique"));
  assert.equal(unique.length, 1);
  assert.equal(unique[0].phase, "transaction");
  assert.deepEqual(unique[0].on, ["create", "update", "attach", "link"]);
  assert.deepEqual(m.pages, [{ name: "main", level: "work", title: "Studio", titleKey: "studio-page-main", icon: "studio.svg", requires: { profiles: ["studio:viewer"] } }]);
  assert.deepEqual(m.color, { start: 15 });
  assert.deepEqual(Object.keys(m.icons).sort(), ["module-source.svg", "source-file.svg", "studio.svg"]);
  assert.equal(m.ui, "studio.js");
  const aspect = m.aspects.find((a) => a.name.endsWith("sources"));
  assert.deepEqual(aspect.icons, { "studio:ModuleSource": "module-source.svg", "studio:SourceFile": "source-file.svg" });
  const type = (n) => cat.types.find((t) => t.name === n);
  assert.equal(type("studio:ModuleSource").iconWeight, 100);
  assert.equal(type("studio:SourceFile").iconWeight, 50);
  for (const n of ["studio:ModuleSource", "studio:SourceFile"]) {
    assert.equal(type(n).noFreeze, true, n);
    assert.equal(type(n).notClonable, true, n);
  }
});

test("the browser code compiles strictly and stays in the module's namespace; foreign tags and imports are refused", { skip: typecatSkip }, async () => {
  const { compileUi } = await typecat("ui.mjs");
  const own = compileUi("studio", fileURLToPath(new URL("i3cm/ui/", repo)));
  assert.deepEqual(own.issues, []);
  assert.deepEqual(own.files.map(([f]) => f).sort(), ["picker.js", "sources.js", "studio.js"]);
  // relative imports of .ts files become .js in the package
  assert.match(own.files.find(([f]) => f === "studio.js")[1].toString(), /from "\.\/sources\.js"/);
  const bad = compileUi("studio", fileURLToPath(new URL("test/ui/bad/", repo)));
  const ids = bad.issues.map((i) => `${i.error_id} ${i.file.split("/").pop()}`);
  assert.ok(ids.includes("ui.tag_name foreign-tag.js"), ids.join(", "));
  assert.ok(ids.includes("ui.import foreign-import.js"), ids.join(", "));
});

test("the icons pass the kernel's icon check; an icon with a script is refused", { skip: typecatSkip }, async () => {
  const { checkSvg } = await typecat("icons.mjs");
  for (const f of ["module-source.svg", "source-file.svg", "studio.svg"]) assert.deepEqual(checkSvg(read(`ui/icons/${f}`)), [], f);
  const bad = checkSvg(readRepo("test/ui/bad/script.svg"));
  assert.ok(bad.some((i) => i.error_id === "icon.element" && i.severity === "error"), JSON.stringify(bad));
});

test("a work page without its icon, or without the file of it, is refused", { skip: typecatSkip }, async () => {
  const { buildCatalog } = await typecat("typecat.mjs");
  const dir = mkdtempSync(join(tmpdir(), "studio-icon-"));
  try {
    cpSync(fileURLToPath(new URL("i3cm/", repo)), join(dir, "i3cm"), { recursive: true });
    const ts = join(dir, "i3cm", "module.ts");
    writeFileSync(ts, readFileSync(ts, "utf8").replace(' icon: "studio.svg",', ""));
    const issues = [];
    buildCatalog(kernelTypes, { modules: [dir], issues });
    assert.ok(issues.some((i) => i.error_id === "page.no_icon"), issues.map((i) => i.error_id).join(", "));
    // a name without its file
    cpSync(fileURLToPath(new URL("i3cm/module.ts", repo)), ts);
    rmSync(join(dir, "i3cm", "ui", "icons", "studio.svg"));
    const missing = [];
    buildCatalog(kernelTypes, { modules: [dir], issues: missing });
    assert.ok(missing.some((i) => i.error_id === "icon.missing"), missing.map((i) => i.error_id).join(", "));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a declared page without its template is refused", { skip: typecatSkip }, async () => {
  const { buildCatalog } = await typecat("typecat.mjs");
  const dir = mkdtempSync(join(tmpdir(), "studio-page-"));
  try {
    cpSync(fileURLToPath(new URL("i3cm/", repo)), join(dir, "i3cm"), { recursive: true });
    const html = join(dir, "i3cm", "ui", "studio.html");
    writeFileSync(html, readFileSync(html, "utf8").replace(/<template data-page="studio"[\s\S]*?<\/template>\n?/, ""));
    const issues = [];
    buildCatalog(kernelTypes, { modules: [dir], issues });
    assert.ok(issues.some((i) => i.error_id === "page.no_template"), issues.map((i) => i.error_id).join(", "));
  } finally { rmSync(dir, { recursive: true, force: true }); }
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
