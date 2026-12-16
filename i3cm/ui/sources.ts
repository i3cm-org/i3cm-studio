// Helpers of the workbench without DOM: finding declarations in module source files when the
// server gives no positions, the content operation of orders, and the rules for a new module.

/** A source file as the workbench holds it: path relative to `i3cm/` and its text. */
export interface Source { path: string; text: string }
/** A place in the sources, 1-based. */
export interface Position { file: string; line: number; column: number }

/**
 * Position of a catalog element in the files, or null.
 * kind: "type" (class), "aspect" (aspect("name", …)), "profile" (name: "…" in module.ts),
 * "room" (string in the rooms list of module.ts); in the lists of module.ts also "operation"
 * and "carrier" (`name: "…"`), "hook" and "schedule" (`op: "…"`, the first one naming the
 * operation; `nth` picks a later one, counted from 0) and "filter" (key of `filters`).
 * The local part of a qualified name (`ns:Local`) is what the source spells.
 */
export function locate(files: Source[], kind: string, name: string, nth = 0): Position | null {
  const local = name.includes(":") ? name.slice(name.indexOf(":") + 1) : name;
  const esc = local.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const list = LISTS[kind];
  if (list) return locateInList(files, list, esc, nth);
  const patterns: RegExp[] = ({
    type: [new RegExp(`\\bclass\\s+${esc}\\b`)],
    aspect: [new RegExp(`\\baspect\\(\\s*["'\`]${esc}["'\`]`)],
    profile: [new RegExp(`\\bname\\s*:\\s*["'\`]${esc}["'\`]`)],
    room: [new RegExp(`\\brooms\\b[^=]*=\\s*\\[[^\\]]*["'\`]${esc}["'\`]`, "s"), new RegExp(`["'\`]${esc}["'\`]`)],
  } as Record<string, RegExp[]>)[kind] ?? [];
  const order = (f: Source) => (kind === "profile" || kind === "room" ? (f.path.endsWith("module.ts") ? 0 : 1) : 0);
  for (const re of patterns) {
    for (const f of [...files].sort((a, b) => order(a) - order(b))) {
      const m = re.exec(f.text);
      if (!m) continue;
      let index = m.index;
      if (kind === "room") index = f.text.indexOf(local, m.index);
      return { file: f.path, ...lineColumn(f.text, index) };
    }
  }
  return null;
}

interface ListRule { list: string; item: (n: string) => string }
// Declarations inside one export of module.ts: the export, then the item within it.
const LISTS: Record<string, ListRule> = {
  operation: { list: "operations", item: (n) => `\\bname\\s*:\\s*["'\`]${n}["'\`]` },
  carrier: { list: "carriers", item: (n) => `\\bname\\s*:\\s*["'\`]${n}["'\`]` },
  hook: { list: "hooks", item: (n) => `\\bop\\s*:\\s*["'\`]${n}["'\`]` },
  schedule: { list: "schedules", item: (n) => `\\bop\\s*:\\s*["'\`]${n}["'\`]` },
  filter: { list: "filters", item: (n) => `(?<=^|[\\s{,])["'\`]?${n}["'\`]?\\s*:\\s*\\{|\\bname\\s*:\\s*["'\`]${n}["'\`]` },
};

// Entries are counted across the files in the order searched (module.ts first), so `nth` picks the
// same entry as the catalog lists; comments are blanked first, so commented-out entries do not count.
function locateInList(files: Source[], { list, item }: ListRule, esc: string, nth: number): Position | null {
  const head = new RegExp(`\\bexport\\s+const\\s+${list}\\b`);
  const order = (f: Source) => (f.path.endsWith("module.ts") ? 0 : 1);
  let left = nth;
  for (const f of [...files].sort((a, b) => order(a) - order(b))) {
    const text = blankComments(f.text);
    const h = head.exec(text);
    if (!h) continue;
    const next = /\bexport\s+const\s+\w+/g;
    next.lastIndex = h.index + h[0].length;
    const end = next.exec(text)?.index ?? text.length;
    const found = [...text.slice(h.index, end).matchAll(new RegExp(item(esc), "gm"))];
    if (left >= found.length) { left -= found.length; continue; }
    return { file: f.path, ...lineColumn(f.text, h.index + (found[left].index ?? 0)) };
  }
  return null;
}

/**
 * The text with `//` and `/* *\/` comments replaced by spaces (line breaks kept), strings untouched:
 * offsets, lines and columns stay those of the original.
 */
export function blankComments(text: string): string {
  let out = "";
  for (let i = 0; i < text.length;) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
    } else if (c === "/" && text[i + 1] === "/") {
      const j = text.indexOf("\n", i);
      const stop = j < 0 ? text.length : j;
      out += " ".repeat(stop - i);
      i = stop;
    } else if (c === "/" && text[i + 1] === "*") {
      const j = text.indexOf("*/", i + 2);
      const stop = j < 0 ? text.length : j + 2;
      out += text.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else { out += c; i++; }
  }
  return out;
}

/** 1-based line and column of a character offset. */
export function lineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset);
  const line = before.split("\n").length;
  const column = offset - before.lastIndexOf("\n");
  return { line, column };
}

/** Last path segment, used as file name of the object's content. */
export function baseName(path: string): string {
  return path.split("/").pop() ?? path;
}

/** UTF-8 text as base64 (for the `content` operation of orders). */
export function base64Text(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** An order operation that sets the content of an object. */
export interface ContentOp { op: "content"; id: string; mediaType: string; filename: string; base64: string }

/** Order operation that sets the content of an object (id or ref) to a text file. */
export function contentOp(id: string, path: string, text: string): ContentOp {
  return { op: "content", id, mediaType: "text/plain", filename: baseName(path), base64: base64Text(text) };
}

/**
 * Whether `name` can name a new module: a letter, then letters, digits, `_` or `-`, at most 64
 * characters (the rule of `i3cm scaffold`).
 */
export function moduleNameOk(name: string): boolean {
  return /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name);
}

/** The first `module.ts` of a new module; the name is written as a JSON string literal. */
export function moduleTs(name: string): string {
  const q = JSON.stringify(name);
  return `import type { ProfileDef } from "@i3cm/lib";\n\nexport const module = { name: ${q}, requires: ["base"] };\nexport const rooms: string[] = [${q}];\nexport const profiles: ProfileDef[] = [];\n`;
}

/** Whether `path` is a path inside the module: relative, `/` as separator, no empty, `.`, `..` or hidden parts
 *  (the rule of the server's hooks and of `i3cm studio`). */
export function pathOk(path: string): boolean {
  return !path.startsWith("/") && !path.includes("\\") && !path.split("/").some((c) => !c || c === "." || c === ".." || c.startsWith("."));
}
