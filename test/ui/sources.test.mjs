// Helpers of the workbench without DOM (i3cm/ui/sources.ts):
//   node --experimental-strip-types --test test/ui/sources.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { locate, blankComments, lineColumn, baseName, base64Text, contentOp, moduleNameOk, moduleTs, pathOk } from "../../i3cm/ui/sources.ts";

const files = [
  { path: "types/loan.ts", text: 'import { ns } from "@i3cm/lib";\n\n@ns("lend")\nexport class Loan {\n  due?: LocalDate;\n}\n' },
  { path: "aspects/loans.ts", text: 'export const loans = aspect("loans", {\n  entry: { type: "lend:Loan" },\n});\n' },
  { path: "module.ts", text: 'export const rooms: string[] = ["lend"];\nexport const profiles = [\n  { name: "clerk", rights: [] },\n];\n' },
];

test("locating declarations", () => {
  assert.deepEqual(locate(files, "type", "lend:Loan"), { file: "types/loan.ts", line: 4, column: 8 });
  assert.deepEqual(locate(files, "aspect", "lend:loans"), { file: "aspects/loans.ts", line: 1, column: 22 });
  assert.deepEqual(locate(files, "profile", "lend:clerk"), { file: "module.ts", line: 3, column: 5 });
  assert.deepEqual(locate(files, "room", "lend"), { file: "module.ts", line: 1, column: 34 });
  assert.equal(locate(files, "type", "lend:Missing"), null);
});

test("locating module code in module.ts", () => {
  const text = [
    'export const profiles: ProfileDef[] = [ { name: "check", rights: [] } ];',
    'export const carriers: CarrierDef[] = [ { name: "system", profiles: [] } ];',
    "export const operations: OperationDef[] = [",
    '  { name: "remind" },',
    '  { name: "check" },',
    "];",
    "export const hooks: HookDef[] = [",
    '  { type: "lend:Loan", on: "create", phase: "before", op: "check" },',
    '{ type: "lend:Loan", on: "update", op: "check" },',
    "];",
    'export const schedules: ScheduleDef[] = [ { op: "remind", rrule: "FREQ=DAILY" } ];',
    "export const filters: Record<string, FilterDef> = {",
    "  late: { type: \"lend:Loan\", where: \"due < today()\" },",
    '  "open": { type: "lend:Loan", where: "returned = false" },',
    "};",
  ].join("\n");
  const code = [{ path: "types/loan.ts", text: "export const x = 1;" }, { path: "module.ts", text }];
  assert.deepEqual(locate(code, "operation", "check"), { file: "module.ts", line: 5, column: 5 });
  assert.deepEqual(locate(code, "carrier", "lend:system"), { file: "module.ts", line: 2, column: 43 });
  assert.deepEqual(locate(code, "hook", "check"), { file: "module.ts", line: 8, column: 55 });
  assert.deepEqual(locate(code, "hook", "check", 1), { file: "module.ts", line: 9, column: 36 });
  assert.equal(locate(code, "hook", "check", 2), null);
  assert.deepEqual(locate(code, "schedule", "remind"), { file: "module.ts", line: 11, column: 45 });
  assert.deepEqual(locate(code, "filter", "lend:late"), { file: "module.ts", line: 13, column: 3 });
  assert.deepEqual(locate(code, "filter", "lend:open"), { file: "module.ts", line: 14, column: 3 });
  assert.equal(locate(code, "operation", "missing"), null);
  assert.equal(locate(code, "hook", "remind"), null);
  // the list may be in several files: each file is searched within its own list
  const two = [
    { path: "module.ts", text: 'export const operations = [ { name: "a" } ];\nexport const hooks = [];\n' },
    { path: "more/module.ts", text: '// other\nexport const operations = [\n  { name: "b" },\n];\n' },
  ];
  assert.deepEqual(locate(two, "operation", "b"), { file: "more/module.ts", line: 3, column: 5 });
  assert.deepEqual(locate(two, "operation", "a"), { file: "module.ts", line: 1, column: 31 });
});

test("comments do not count, and entries are counted across files", () => {
  assert.equal(blankComments('a // x "y"\nb /* c\nd */ e "//no" \'/*\''), 'a         \nb     \n     e "//no" \'/*\'');
  const files = [
    { path: "module.ts", text: 'export const hooks = [\n  // { op: "check" },\n  { op: "check" },\n];\n' },
    { path: "extra/module.ts", text: 'export const hooks = [ /* { op: "check" } */ { op: "check" } ];\n' },
  ];
  assert.deepEqual(locate(files, "hook", "check", 0), { file: "module.ts", line: 3, column: 5 });
  assert.deepEqual(locate(files, "hook", "check", 1), { file: "extra/module.ts", line: 1, column: 48 });
  assert.equal(locate(files, "hook", "check", 2), null);
});

test("lines, columns and file names", () => {
  assert.deepEqual(lineColumn("ab\ncde\nf", 4), { line: 2, column: 2 });
  assert.equal(baseName("types/loan.ts"), "loan.ts");
  assert.equal(baseName("module.ts"), "module.ts");
});

test("content operation with UTF-8 text", () => {
  assert.equal(base64Text("Größe"), Buffer.from("Größe", "utf8").toString("base64"));
  assert.deepEqual(contentOp("f", "types/a.ts", "x"), { op: "content", id: "f", mediaType: "text/plain", filename: "a.ts", base64: "eA==" });
  const big = "ä".repeat(100000);
  assert.equal(Buffer.from(base64Text(big), "base64").toString("utf8"), big);
});

// The rule of `i3cm scaffold` for module names. The same table stands in the kernel's tests of the
// rule, so a change of the rule shows in both repositories.
const VALID_NAMES = ["a", "lend", "my_club", "a-b", "Tasks2", "Z9", "x_", "a".repeat(64)];
const INVALID_NAMES = ["", "1x", "_x", "-x", "a b", "a.b", "a/b", "ä", 'x"; alert(1); "', "../x", "a".repeat(65)];

test("module names follow the rule of the scaffold", () => {
  for (const ok of VALID_NAMES) assert.ok(moduleNameOk(ok), `valid: ${JSON.stringify(ok)}`);
  for (const bad of INVALID_NAMES) assert.ok(!moduleNameOk(bad), `invalid: ${JSON.stringify(bad)}`);
});

test("a new module.ts names the module and its room as string literals", () => {
  for (const name of VALID_NAMES) {
    const ts = moduleTs(name);
    assert.ok(ts.includes(`export const module = { name: ${JSON.stringify(name)}, requires: ["base"] };`), name);
    assert.ok(ts.includes(`export const rooms: string[] = [${JSON.stringify(name)}];`), name);
    assert.match(ts, /^import type \{ ProfileDef \} from "@i3cm\/lib";/);
  }
  // a name that is not valid is still quoted safely
  assert.ok(moduleTs('x"; y').includes('name: "x\\"; y"'));
});

test("paths of new files stay inside the module", () => {
  for (const ok of ["module.ts", "types/a.ts", "ui/lend.html", "a/b/c.ts"]) assert.ok(pathOk(ok), ok);
  for (const bad of ["", "/abs.ts", "../x.ts", "a/../b.ts", "./a.ts", "a//b.ts", ".hidden.ts", "a/.git/x", "a\\b.ts", "a/"]) assert.ok(!pathOk(bad), bad);
});
