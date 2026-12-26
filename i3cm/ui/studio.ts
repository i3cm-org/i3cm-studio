// Browser code of the studio: the workbench <studio-workbench> on the page `main`. Built from the
// frame's <base-code-editor>, <base-diagram> and <base-issue-list> (registered by the frame for
// every page) and the helpers of "@i3cm/ui"; it imports nothing else but its own files.
import { I3cmElement, ApiError, el, packages, fromCheckApi, positionOf, modeOf, languageOf, referenceSnippet } from "@i3cm/ui";
import type { BaseCodeEditor, BaseDiagram, BaseIssueList, Issue } from "@i3cm/ui";
import { locate, contentOp, moduleNameOk, moduleTs, pathOk } from "./sources.ts";
import type { Source, ContentOp } from "./sources.ts";
import { Picker } from "./picker.ts";

/** The names of the studio's declarations the workbench works with (see types/sources.ts). */
export const NAMES = {
  container: "studio:ModuleSource",
  nameAttr: "name",
  file: "studio:SourceFile",
  pathAttr: "path",
  fileEnd: "files",
  reference: "studio:SourceFile.module",
  room: "studio",
  check: "/v1/catalog/check",
} as const;

/** Page size for lists read from the API (within the limits the server allows). */
export const PAGE = 500;
/** At most this many pages per list: a server that ignored `after` or `offset` would repeat a page. */
export const MAX_PAGES = 500;
/** Files loaded at the same time when a module is opened. */
const BATCH = 20;
/** How often a check answered `check.busy` is tried again, and after how many milliseconds. */
export const BUSY_RETRIES = 3;
export const BUSY_DELAY = 2000;
/** Uploads sent at the same time (the server allows 8 running uploads per upload token). */
const UPLOADS = 4;
/** Errors of an order that leave everything unchanged and name a file. */
const FILE_ERRORS = ["lock.held", "object.frozen"];

const STYLE_ID = "studio-workbench-style";
const STYLE = `
studio-workbench { display: block; height: 100%; }
.studio-wb { display: grid; grid-template-rows: auto minmax(160px, 35%) 1fr; gap: 8px; height: 100%; min-height: 600px; }
.studio-wb-bar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.studio-wb-bar .studio-wb-spacer { flex: 1; }
.studio-wb-state, .studio-wb-hint { color: var(--colorNeutralForeground3); }
.studio-wb-hint:empty { display: none; }
.studio-wb-select { font: inherit; padding: 4px 6px; border-radius: 4px; border: 1px solid var(--colorNeutralStroke1);
  background: var(--colorNeutralBackground1); color: var(--colorNeutralForeground1); max-width: 320px; }
.studio-wb-pick { display: inline-flex; gap: 6px; align-items: center; cursor: pointer; }
.studio-wb-pick-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.studio-wb-panel { position: fixed; z-index: 10; box-sizing: border-box; width: 320px; padding: 8px; background: var(--colorNeutralBackground1);
  border: 1px solid var(--colorNeutralStroke1); border-radius: 4px; box-shadow: var(--shadow16); }
.studio-wb-options { list-style: none; margin: 0; padding: 0; max-height: 240px; overflow: auto; }
.studio-wb-options li { padding: 4px 8px; cursor: pointer; overflow-wrap: anywhere; }
.studio-wb-options li:hover, .studio-wb-options li:focus { background: var(--colorNeutralBackground1Hover); }
.studio-wb-options li[aria-selected="true"] { font-weight: var(--fontWeightSemibold); }
.studio-wb-top, .studio-wb-left, .studio-wb-mid, .studio-wb-right { background: var(--colorNeutralBackground1);
  border-radius: var(--borderRadiusLarge, 6px); box-shadow: var(--shadow2); padding: 8px; min-height: 0; overflow: auto; }
.studio-wb-cols { display: grid; grid-template-columns: minmax(180px, 1fr) minmax(0, 3fr) minmax(200px, 1.2fr); gap: 8px; min-height: 0; }
.studio-wb-mid { display: grid; grid-template-rows: auto 1fr; gap: 8px; overflow: hidden; }
.studio-wb-pkg summary { cursor: pointer; font-weight: var(--fontWeightSemibold); padding: 4px 0; }
.studio-wb-group { color: var(--colorNeutralForeground3); margin: 6px 0 2px 8px; font-size: var(--fontSizeBase200); }
.studio-wb-items { list-style: none; margin: 0; padding: 0 0 0 16px; }
.studio-wb-items li { padding: 2px 0; }
studio-workbench base-code-editor[mode="aspect"] { --ce-bg: color-mix(in srgb, var(--colorPaletteGreenBackground2, #9fd89f) 25%, var(--colorNeutralBackground1)); }
studio-workbench base-code-editor[mode="view"] { --ce-bg: color-mix(in srgb, var(--colorPaletteMarigoldBackground2, #f9e2ae) 35%, var(--colorNeutralBackground1)); }
`;

/** English texts; the module's .ftl files translate them under the same keys. */
const EN: Record<string, string> = {
  "studio-wb-module": "Module",
  "studio-wb-file": "File",
  "studio-wb-search": "Search…",
  "studio-wb-hit": "1 hit",
  "studio-wb-hits": "{ $n } hits",
  "studio-wb-no-hits": "No hits for “{ $q }”",
  "studio-wb-types": "Types",
  "studio-wb-source": "Source",
  "studio-wb-issues": "Issues",
  "studio-wb-mode-type": "Type",
  "studio-wb-mode-aspect": "Aspect",
  "studio-wb-mode-view": "View",
  "studio-wb-new-module": "New module",
  "studio-wb-save": "Save",
  "studio-wb-new-file": "New file",
  "studio-wb-delete-file": "Delete file",
  "studio-wb-set-reference": "Set reference",
  "studio-wb-set-reference-title": "Show a type above and insert a reference to it",
  "studio-wb-no-module": "No module yet: create one with New module.",
  "studio-wb-loading": "Loading…",
  "studio-wb-discard": "Discard unsaved changes?",
  "studio-wb-checking": "Checking…",
  "studio-wb-check-failed": "Check failed: { $message }",
  "studio-wb-check-unavailable": "The source check is not available on this server: the diagram shows the installed catalog and no issues.",
  "studio-wb-check-busy": "The source check is busy: the issues shown are from the last check. It is tried again shortly, and after the next change.",
  "studio-wb-not-in-sources": "{ $name }: not in the sources of this module",
  "studio-wb-no-sources": "{ $module }: no sources ({ $message })",
  "studio-wb-not-found": "{ $name }: not found in the sources of { $module }",
  "studio-wb-read-only": "{ $module }:{ $path } (read only)",
  "studio-wb-nothing-to-save": "Nothing to save.",
  "studio-wb-saving": "Saving…",
  "studio-wb-saved": "Saved { $count } file(s).",
  "studio-wb-save-failed": "Save failed, nothing saved: { $message }",
  "studio-wb-ask-module": "Name of the module (as in module.ts):",
  "studio-wb-created-nothing": "The server confirmed the order but named no new object.",
  "studio-wb-bad-module-name": "{ $name }: a module name starts with a letter, then letters, digits, _ and -, at most 64 characters",
  "studio-wb-no-room": "The room { $room } is not readable here: nothing was created. Ask for a profile of the studio.",
  "studio-wb-module-no-room": "The module names no room you may read: no file was created in it.",
  "studio-wb-ask-path": "Path of the new file, relative to i3cm/:",
  "studio-wb-bad-path": "{ $path }: not a path inside the module.",
  "studio-wb-exists": "{ $path } exists.",
  "studio-wb-ask-delete": "Delete { $path }?",
  "studio-wb-file-error": "{ $path }: { $message }; nothing was changed.",
  "studio-wb-lock-held": "locked by someone else (lock.held)",
  "studio-wb-frozen": "frozen (object.frozen)",
  "studio-wb-group-types": "Types",
  "studio-wb-group-aspects": "Aspects",
  "studio-wb-group-profiles": "Profiles",
  "studio-wb-group-rooms": "Rooms",
  "studio-wb-group-operations": "Operations",
  "studio-wb-group-hooks": "Hooks",
  "studio-wb-group-schedules": "Schedules",
  "studio-wb-group-filters": "Filters",
  "studio-wb-group-carriers": "Carriers",
  "studio-wb-pkg-editing": "editing",
  "studio-wb-pkg-read-only": "read only",
};

/** A source file in the workbench: object id, path below i3cm/, text in the editor, text last saved. */
interface WbFile extends Source { id: string; saved: string }
/** The module being edited: its container object, name and the room its new files go to (null: none readable). */
interface Container { id: string; name: string; room: string | null }
interface Summary { id: string; displayName?: string }
interface ObjectDetail { id?: string; room?: string | null; rooms?: string[]; parts?: Array<{ type: string; attributes?: Record<string, unknown> }> }
interface Catalog { modules?: unknown[]; types?: Array<{ name: string; ns?: string }>; references?: unknown[] }
type Positions = Record<string, { file: string; line?: number; column?: number }>;
interface CheckAnswer { catalog?: Catalog | null; issues?: Array<Parameters<typeof fromCheckApi>[0]>; positions?: Positions }
type Place = { file: string | null; line?: number | null; column?: number | null };
type Mode = "type" | "aspect" | "view";

/** A random key for `Idempotency-Key` (crypto.randomUUID needs a secure context). */
function idempotencyKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

/**
 * <studio-workbench>: edit the source files of the modules under development (`studio:SourceFile`
 * parts of a `studio:ModuleSource`), check their unsaved state with the server after each change, and
 * show the catalog as packages and as a diagram. Left the packages, in the middle the editor with the
 * modes type, aspect and view, right the issues, above the diagram.
 */
export class StudioWorkbench extends I3cmElement {
  files: WbFile[] = [];
  container: Container | null = null;
  /** The last good catalog (named `cat`: `catalog` is the frame's property). */
  cat: Catalog | null = null;
  positions: Positions = {};
  mode: Mode = "type";
  current: WbFile | null = null;
  checkAvailable = true;
  /** Milliseconds before a busy check is tried again (tests shorten it). */
  busyDelay = BUSY_DELAY;
  installed: Record<string, Source[]> = {};
  #seq = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #retry: ReturnType<typeof setTimeout> | undefined;
  #built = false;
  /** Asks before the page is left with unsaved changes; hooked while the workbench is in the document. */
  #leave = (ev: Event): void => {
    if (this.isConnected && this.dirtyFiles().length) { ev.preventDefault(); (ev as BeforeUnloadEvent).returnValue = ""; }
  };

  select!: Picker;
  fileSelect!: Picker;
  modes!: HTMLElement & { activeid?: string };
  diagram!: BaseDiagram;
  editor!: BaseCodeEditor;
  issues!: BaseIssueList;
  packagesBox!: HTMLElement;
  state!: HTMLElement;
  hint!: HTMLElement;

  /** A text of the module in the user's language, English where it has none. */
  tx(key: string, args: Record<string, unknown> = {}): string {
    const s = this.t(key, args);
    if (s && s !== key) return s;
    return (EN[key] ?? key).replace(/\{\s*\$(\w+)\s*\}/g, (_, n: string) => String(args[n] ?? `{$${n}}`));
  }

  /** Questions to the user (the tests answer them). */
  ask(message: string, value = ""): string | null { return globalThis.prompt?.(message, value) ?? null; }
  confirmed(message: string): boolean { return globalThis.confirm?.(message) ?? false; }

  connectedCallback(): void {
    // the frame's element schedules update() here; its typings leave the hook out
    (I3cmElement.prototype as I3cmElement & { connectedCallback(): void }).connectedCallback.call(this);
    if (typeof window !== "undefined") window.addEventListener("beforeunload", this.#leave);
    // back in the document: the check that removing it dropped runs again
    if (this.#built && this.container) void this.check();
  }

  /** Removed from the document: no timer, retry or pending check acts on it any more, and leaving
   *  the page no longer asks for it. Its state stays, for when it is put back. */
  disconnectedCallback(): void {
    clearTimeout(this.#timer);
    clearTimeout(this.#retry);
    this.#timer = this.#retry = undefined;
    this.#seq++;
    for (const p of [this.select, this.fileSelect]) if (p?.open) p.close(false);
    if (typeof window !== "undefined") window.removeEventListener("beforeunload", this.#leave);
  }

  update(): void {
    if (this.#built) return;
    this.#built = true;
    this.build();
    void this.start();
  }

  build(): void {
    // the style once per document, in the light DOM like the frame's rules (inline styles are allowed by the CSP)
    if (typeof document.getElementById === "function" && document.head && !document.getElementById(STYLE_ID))
      document.head.append(el("style", { id: STYLE_ID }, STYLE));
    // the frame's texts for the search field, in the module's words; the frame fills in {n} and {q}
    const slotText = (s: string): string => ({ "Search…": this.tx("studio-wb-search"), "1 hit": this.tx("studio-wb-hit"),
      "{n} hits": this.tx("studio-wb-hits", { n: "{n}" }), "No hits for “{q}”": this.tx("studio-wb-no-hits", { q: "{q}" }) })[s] ?? s;
    this.select = new Picker(this.tx("studio-wb-module"), slotText,
      (id) => void this.open(id).catch((e) => { this.state.textContent = message(e); }));
    this.diagram = el("base-diagram", { label: this.tx("studio-wb-types") }) as BaseDiagram;
    this.packagesBox = el("div", { class: "studio-wb-packages" });
    this.fileSelect = new Picker(this.tx("studio-wb-file"), slotText, (id) => this.edit(this.files.find((f) => f.id === id) ?? null));
    this.modes = el("fluent-tablist", { class: "studio-wb-modes", size: "small" },
      el("fluent-tab", { id: "studio-wb-type" }, this.tx("studio-wb-mode-type")),
      el("fluent-tab", { id: "studio-wb-aspect" }, this.tx("studio-wb-mode-aspect")),
      el("fluent-tab", { id: "studio-wb-view" }, this.tx("studio-wb-mode-view")));
    this.modes.addEventListener("change", () => this.setMode(this.modes.activeid?.slice("studio-wb-".length) as Mode | undefined));
    this.editor = el("base-code-editor", { label: this.tx("studio-wb-source"), mode: "type" }) as BaseCodeEditor;
    this.state = el("span", { class: "studio-wb-state", role: "status" });
    this.hint = el("div", { class: "studio-wb-hint", role: "status" });
    this.issues = el("base-issue-list", { label: this.tx("studio-wb-issues") }) as BaseIssueList;
    const button = (key: string, fn: () => unknown, title?: string) =>
      el("fluent-button", { size: "small", onclick: () => void fn(), title: title ?? null }, this.tx(key));
    this.replaceChildren(el("div", { class: "studio-wb" },
      el("div", { class: "studio-wb-bar" }, el("strong", {}, this.tx("studio-wb-module")), this.select.root, button("studio-wb-new-module", () => this.newModule()),
        el("span", { class: "studio-wb-spacer" }), this.state),
      el("div", { class: "studio-wb-top" }, this.diagram),
      el("div", { class: "studio-wb-cols" },
        el("div", { class: "studio-wb-left" }, this.packagesBox),
        el("div", { class: "studio-wb-mid" },
          el("div", { class: "studio-wb-bar" }, this.modes, this.fileSelect.root,
            button("studio-wb-save", () => this.save(), "Ctrl+S"), button("studio-wb-new-file", () => this.newFile()),
            button("studio-wb-delete-file", () => this.deleteFile()),
            button("studio-wb-set-reference", () => this.setReference(), this.tx("studio-wb-set-reference-title"))),
          this.editor),
        el("div", { class: "studio-wb-right" }, this.hint, this.issues))));
    this.editor.addEventListener("change", () => this.bufferChanged());
    this.editor.addEventListener("save", () => void this.save());
    this.issues.addEventListener("reveal", (ev) => this.reveal((ev as CustomEvent<Issue>).detail));
    this.diagram.addEventListener("open-type", (ev) => void this.goTo("type", (ev as CustomEvent<{ name: string }>).detail.name));
  }

  async json<T = unknown>(path: string, init?: RequestInit): Promise<T> { return (await this.api(path, init)).json() as Promise<T>; }

  /**
   * All pages of a list, `size` items per request, each id once. `next(page, pages)` gives the
   * query of the next page (`pages`: requests made so far). By key (`after`) a short page is the
   * last; by offset (`byOffset`) the server may leave out items the caller cannot read, so only an
   * empty page is. A page without a new id also ends the list, and after `MAX_PAGES` it stops with
   * an error, so a server that ignores `after` or `offset` cannot keep it reading forever.
   */
  async all(path: string, next: (page: Summary[], pages: number) => string, { size = PAGE, byOffset = false } = {}): Promise<Summary[]> {
    const out: Summary[] = [];
    const seen = new Set<string>();
    for (let query = `limit=${size}`, pages = 1; pages <= MAX_PAGES; pages++) {
      const page = await this.json<Summary[]>(`${path}?${query}`);
      const fresh = page.filter((x) => !seen.has(x.id));
      for (const x of fresh) { seen.add(x.id); out.push(x); }
      if (!fresh.length || (!byOffset && page.length < size)) return out;
      query = `limit=${size}&${next(page, pages)}`;
    }
    throw new Error(`${path}: more than ${MAX_PAGES} pages`);
  }

  /** One order; a fresh Idempotency-Key per order, so a retry of the same request does not write twice. */
  order(ops: Array<Record<string, unknown> | ContentOp>): Promise<{ created?: Record<string, string> }> {
    return this.json("/v1/orders", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey() }, body: JSON.stringify({ ops }) });
  }

  /**
   * Upload texts through the server's upload (one upload token for all of them); each is answered
   * with a pickup ticket that a `content` operation of an order attaches. Size is no reason for a
   * refusal here: only the admin's limit of uploads applies.
   */
  async upload(texts: string[]): Promise<string[]> {
    if (!texts.length) return [];
    const t = await this.json<{ token: string; url: string }>("/v1/upload-tokens", { method: "POST" });
    // the answer names the address of the tenant's uploads; the request goes through api() all the same
    const tenant = t.url.split("/").pop() ?? "";
    const one = async (text: string): Promise<string> => (await this.json<{ ticket: string }>(
      `/upload/${encodeURIComponent(tenant)}?single=1&mediaType=text%2Fplain`,
      { method: "POST", headers: { Authorization: `Upload ${t.token}` }, body: new Blob([text], { type: "text/plain" }) })).ticket;
    const tickets: string[] = [];
    for (let i = 0; i < texts.length; i += UPLOADS) {
      // every upload of a batch ends before the next starts: a ticket that arrives after another upload failed is given up too
      const done = await Promise.allSettled(texts.slice(i, i + UPLOADS).map(one));
      for (const d of done) if (d.status === "fulfilled") tickets.push(d.value);
      const failed = done.find((d): d is PromiseRejectedResult => d.status === "rejected");
      if (failed) { this.release(tickets); throw failed.reason; }
    }
    return tickets;
  }

  /** Give up tickets no order attached (a failed order), so they stop counting against the limits. */
  release(tickets: string[]): void {
    for (const ticket of tickets)
      void this.api("/v1/tickets/release", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticket }) }).catch(() => {});
  }

  /** One order with content from tickets; the tickets are given up if the order fails. */
  async orderWith(tickets: string[], ops: Array<Record<string, unknown> | ContentOp>): Promise<{ created?: Record<string, string> }> {
    try { return await this.order(ops); } catch (e) { this.release(tickets); throw e; }
  }

  async start(): Promise<void> {
    try {
      const list = await this.all(`/v1/types/${encodeURIComponent(NAMES.container)}/objects`,
        (page) => `after=${encodeURIComponent(page[page.length - 1].id)}`);
      this.select.choices = list.map((o) => ({ id: o.id, label: o.displayName ?? o.id }));
      if (list.length) await this.open(this.select.choices[0].id);
      else { this.state.textContent = this.tx("studio-wb-no-module"); await this.check(); }
    } catch (e) { this.state.textContent = message(e); }
  }

  /** Attribute value of a type part from `GET /v1/objects/{id}`. */
  attr(obj: ObjectDetail, type: string, name: string): unknown { return obj.parts?.find((p) => p.type === type)?.attributes?.[name]; }

  /**
   * Open a module. Everything is read first and only then shown, so a failure (also of one file's
   * content) leaves the module open before, its files and the picker as they were.
   */
  async open(id: string, force = false): Promise<void> {
    if (!force && this.dirtyFiles().length && !this.confirmed(this.tx("studio-wb-discard"))) { if (this.container) this.select.value = this.container.id; return; }
    this.state.textContent = this.tx("studio-wb-loading");
    let container: Container, files: WbFile[];
    try {
      const obj = await this.json<ObjectDetail>(`/v1/objects/${id}`);
      // new files go to the first room of the module the caller may read; `room` is kept by the kernel for older readers
      const room = obj.rooms ? (obj.rooms[0] ?? null) : (obj.room ?? null);
      container = { id, name: String(this.attr(obj, NAMES.container, NAMES.nameAttr) ?? ""), room };
      const ends = await this.all(`/v1/objects/${id}/ends/${encodeURIComponent(NAMES.fileEnd)}`, (_, pages) => `offset=${pages * PAGE}`, { byOffset: true });
      const load = async (s: Summary): Promise<WbFile> => {
        const [o, text] = await Promise.all([this.json<ObjectDetail>(`/v1/objects/${s.id}`), this.content(s.id)]);
        const path = this.attr(o, NAMES.file, NAMES.pathAttr);
        return { id: s.id, path: typeof path === "string" && path ? path : (s.displayName ?? s.id), text, saved: text };
      };
      files = [];
      for (let i = 0; i < ends.length; i += BATCH) files.push(...await Promise.all(ends.slice(i, i + BATCH).map(load)));
    } catch (e) {
      // the picker shows the module still open
      if (this.container) this.select.value = this.container.id;
      throw e;
    }
    this.current = null;
    this.container = container;
    this.select.value = id;
    this.diagram.setAttribute("storage-key", `studio-wb:${container.name}`);
    (this.diagram as BaseDiagram & { restore?: () => void }).restore?.();
    this.files = files.sort((x, y) => x.path.localeCompare(y.path));
    this.edit(this.files.find((f) => f.path === "module.ts") ?? this.files[0] ?? null);
    this.state.textContent = "";
    await this.check();
  }

  /** The text of a file: empty only when it has no content yet (`content.none`); any other error is thrown, never shown as an empty file. */
  async content(id: string): Promise<string> {
    try { return await (await this.api(`/v1/objects/${id}/content`)).text(); } catch (e) {
      if (e instanceof ApiError && e.error_id === "content.none") return "";
      throw e;
    }
  }

  dirtyFiles(): WbFile[] { this.capture(); return this.files.filter((f) => f.text !== f.saved); }
  capture(): void { if (this.current) this.current.text = this.editor.value; }

  edit(file: WbFile | null): void {
    this.capture();
    this.current = file;
    if (file) this.setMode(modeOf(file.path), false);
    this.fillFiles();
    this.editor.setAttribute("language", languageOf(file?.path));
    this.editor.value = file?.text ?? "";
    this.editor.markSaved();
    if (file) this.editor.removeAttribute("readonly");
    else this.editor.setAttribute("readonly", "");
    this.markers();
  }

  setMode(mode: Mode | undefined, refill = true): void {
    this.mode = mode ?? "type";
    this.editor.setAttribute("mode", this.mode);
    if (this.modes.activeid !== `studio-wb-${this.mode}`) this.modes.activeid = `studio-wb-${this.mode}`;
    if (refill) {
      this.fillFiles();
      if (this.current && modeOf(this.current.path) !== this.mode) this.edit(this.files.find((f) => modeOf(f.path) === this.mode) ?? null);
    }
  }

  fillFiles(): void {
    const list = this.files.filter((f) => modeOf(f.path) === this.mode);
    this.fileSelect.value = this.current?.id ?? "";
    this.fileSelect.choices = list.map((f) => ({ id: f.id, label: f.path, mark: f.text !== f.saved ? "● " : "" }));
  }

  bufferChanged(): void {
    this.capture();
    this.fillFiles();
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.check(), 500);
  }

  /**
   * Check the unsaved state of all files; show catalog, packages, diagram and issues. A check the
   * server answers with `check.busy` keeps the last issues, shows a hint and is tried again after
   * `busyDelay` up to `BUSY_RETRIES` times; then the hint stays until the next change checks again.
   */
  async check(attempt = 0): Promise<void> {
    // removed from the page (e.g. while a module was still opening): putting it back checks again
    if (!this.isConnected) return;
    const seq = ++this.#seq;
    this.capture();
    let result: CheckAnswer | null = null;
    let busy = false;
    if (this.checkAvailable && this.container) {
      if (!attempt) this.hint.textContent = "";
      this.issues.note = this.tx("studio-wb-checking");
      try {
        result = await this.json<CheckAnswer>(NAMES.check, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ modules: [{ name: this.container.name, files: this.files.map((f) => ({ path: f.path, text: f.text })) }] }) });
      } catch (e) {
        const status = e instanceof ApiError ? e.status : null;
        if (status === 404 || status === 405) this.checkAvailable = false;
        else if (status === 429 && e instanceof ApiError && e.error_id === "check.busy") busy = true;
        else if (seq === this.#seq) this.issues.note = this.tx("studio-wb-check-failed", { message: message(e) });
      }
    }
    if (seq !== this.#seq) return;
    if (busy) {
      this.hint.textContent = this.tx("studio-wb-check-busy");
      // the last issues stay: setting them again ends the "Checking…" note
      this.issues.issues = this.issues.issues ?? [];
      clearTimeout(this.#retry);
      if (attempt < BUSY_RETRIES) this.#retry = setTimeout(() => { if (seq === this.#seq) void this.check(attempt + 1); }, this.busyDelay);
      this.markers();
      return;
    }
    if (result) {
      this.hint.textContent = "";
      this.cat = result.catalog ?? this.cat;
      this.positions = result.positions ?? {};
      const own = this.container?.name ?? null;
      this.issues.issues = (result.issues ?? []).map((i) => fromCheckApi(i, own));
    } else {
      if (!this.cat) this.cat = await this.json<Catalog>("/v1/catalog").catch(() => ({ modules: [], types: [], references: [] }));
      if (seq !== this.#seq) return;
      this.positions = {};
      if (!this.checkAvailable) {
        this.issues.note = this.tx("studio-wb-check-unavailable");
        this.hint.textContent = this.tx("studio-wb-check-unavailable");
      }
    }
    this.diagram.catalog = this.cat;
    if (!this.diagram.shown.length) {
      const own = (this.cat?.types ?? []).filter((t) => t.ns === this.container?.name || t.name.startsWith(`${this.container?.name}:`)).map((t) => t.name);
      if (own.length) this.diagram.show(...own.slice(0, 6));
    }
    this.renderPackages();
    this.markers();
  }

  markers(): void {
    const list = this.issues.issues ?? [];
    this.editor.markers = this.current ? list.filter((i) => i.file === this.current?.path && i.line != null)
      .map((i) => ({ line: i.line as number, severity: i.severity, message: i.description })) : [];
  }

  renderPackages(): void {
    const groups: Array<[string, string, string]> = [
      [this.tx("studio-wb-group-types"), "types", "type"],
      [this.tx("studio-wb-group-aspects"), "aspects", "aspect"],
      [this.tx("studio-wb-group-profiles"), "profiles", "profile"],
      [this.tx("studio-wb-group-rooms"), "rooms", "room"],
      [this.tx("studio-wb-group-operations"), "operations", "operation"],
      [this.tx("studio-wb-group-hooks"), "hooks", "hook"],
      [this.tx("studio-wb-group-schedules"), "schedules", "schedule"],
      [this.tx("studio-wb-group-filters"), "filters", "filter"],
      [this.tx("studio-wb-group-carriers"), "carriers", "carrier"],
    ];
    const short = (name: string) => (name.includes(":") ? name.split(":")[1] : name);
    this.packagesBox.replaceChildren(...packages(this.cat ?? {}, this.container?.name ?? null).map((p) => {
      const d = el("details", { class: "studio-wb-pkg", open: p.editable });
      d.append(el("summary", {}, p.name, p.editable ? el("span", { class: "count" }, this.tx("studio-wb-pkg-editing")) : el("span", { class: "count", title: this.tx("studio-wb-pkg-read-only") }, "🔒")));
      for (const [label, key, kind] of groups) {
        const items = (p as unknown as Record<string, Array<string | { name: string; label: string; nth: number }> | undefined>)[key];
        if (!items?.length) continue;
        d.append(el("div", { class: "studio-wb-group" }, label), el("ul", { class: "studio-wb-items" }, items.map((item) => {
          const { name, label: text, nth } = typeof item === "string" ? { name: item, label: short(item), nth: 0 } : item;
          return el("li", {}, el("a", { class: "link", onclick: () => void this.goTo(kind, name, p.editable, p.name, nth) }, text));
        })));
      }
      return d;
    }));
  }

  /** Open the file of a catalog element at its declaration and show a type in the diagram. */
  async goTo(kind: string, name: string, editable = true, pkg: string | null = null, nth = 0): Promise<void> {
    if (kind === "type") this.diagram.show(name);
    const module = name.includes(":") ? name.split(":")[0] : pkg;
    if (!editable && module && module !== this.container?.name) return this.showInstalled(module, kind, name, nth);
    const pos = (kind === "type" || kind === "aspect" ? positionOf(this.positions, kind, name, this.container?.name ?? null) : null)
      ?? locate(this.files, kind, name, nth);
    if (!pos) { this.state.textContent = this.tx("studio-wb-not-in-sources", { name }); return; }
    this.reveal(pos);
  }

  /** Sources of an installed module (`GET /v1/modules/{name}/sources`), shown read only. */
  async showInstalled(module: string, kind: string, name: string, nth = 0): Promise<void> {
    try {
      this.installed[module] ??= (await this.json<{ files: Source[] }>(`/v1/modules/${encodeURIComponent(module)}/sources`)).files
        .map((f) => ({ path: f.path.replace(/^i3cm\//, ""), text: f.text }));
    } catch (e) { this.state.textContent = this.tx("studio-wb-no-sources", { module, message: message(e) }); return; }
    const files = this.installed[module];
    const pos = locate(files, kind, name, nth);
    const f = pos && files.find((x) => x.path === pos.file);
    if (!pos || !f) { this.state.textContent = this.tx("studio-wb-not-found", { name, module }); return; }
    this.capture();
    this.current = null;
    this.fillFiles();
    this.editor.setAttribute("language", languageOf(f.path));
    this.editor.setAttribute("readonly", "");
    this.editor.value = f.text;
    this.editor.markers = [];
    this.state.textContent = this.tx("studio-wb-read-only", { module, path: f.path });
    this.editor.reveal(pos.line, pos.column);
  }

  reveal(place: Place): void {
    if (!place.file) return;
    const f = this.files.find((x) => x.path === place.file);
    if (!f) return;
    if (f !== this.current) this.edit(f);
    if (place.line) this.editor.reveal(place.line, place.column || 1);
  }

  /** The message of an order's error; for a lock or a frozen object, with the paths of the files the
   *  server names (all of `files` if it names none), or with the module if that is what it names. */
  fileError(e: unknown, files: WbFile[]): string {
    if (e instanceof ApiError && e.error_id && FILE_ERRORS.includes(e.error_id)) {
      const ids = Object.values(e.params ?? {}).filter((v): v is string => typeof v === "string");
      const named = files.filter((f) => ids.includes(f.id));
      // `id` is the locked object: a lock on the module also stops its files, and the file asked for
      // is then only the `part`; linking a new file to its module needs the module as well
      const whole = this.container != null && (e.params?.id === this.container.id || (!named.length && ids.includes(this.container.id)));
      const paths = whole ? `${this.tx("studio-wb-module")} ${this.container?.name}` : (named.length ? named : files).map((f) => f.path).join(", ");
      if (!paths) return message(e);
      const keys: Record<string, string> = { "lock.held": "studio-wb-lock-held", "object.frozen": "studio-wb-frozen" };
      const key = keys[e.error_id] ?? "";
      return this.tx("studio-wb-file-error", { path: paths, message: this.tx(key) });
    }
    return message(e);
  }

  /** Save all changed files: upload each, then one order (content operations): all or nothing. */
  async save(): Promise<void> {
    this.capture();
    const dirty = this.files.filter((f) => f.text !== f.saved);
    if (!dirty.length) { this.state.textContent = this.tx("studio-wb-nothing-to-save"); return; }
    this.state.textContent = this.tx("studio-wb-saving");
    try {
      const tickets = await this.upload(dirty.map((f) => f.text));
      await this.orderWith(tickets, dirty.map((f, i) => contentOp(f.id, f.path, tickets[i])));
      for (const f of dirty) f.saved = f.text;
      this.state.textContent = this.tx("studio-wb-saved", { count: dirty.length });
      this.editor.markSaved();
      this.fillFiles();
    } catch (e) {
      const known = e instanceof ApiError && e.error_id != null && FILE_ERRORS.includes(e.error_id);
      this.state.textContent = known ? this.fileError(e, dirty) : this.tx("studio-wb-save-failed", { message: message(e) });
    }
  }

  async newModule(): Promise<void> {
    // unsaved changes: ask first, before the name and before anything is created
    if (this.dirtyFiles().length && !this.confirmed(this.tx("studio-wb-discard"))) return;
    const name = this.ask(this.tx("studio-wb-ask-module"));
    if (!name) return;
    if (!moduleNameOk(name)) { this.state.textContent = this.tx("studio-wb-bad-module-name", { name }); return; }
    try {
      const rooms = await this.json<Record<string, string>>("/v1/rooms");
      const room = rooms[NAMES.room];
      // without the room the module would land in the root room: create nothing
      if (!room) { this.state.textContent = this.tx("studio-wb-no-room", { room: NAMES.room }); return; }
      const r = await this.order([{ op: "create", ref: "m", room, types: { [NAMES.container]: { [NAMES.nameAttr]: name } } }]);
      const id = r.created?.m;
      if (!id) throw new Error(this.tx("studio-wb-created-nothing"));
      // the module exists from here on, so it stays in the picker even if opening it fails
      this.select.choices = [...this.select.choices, { id, label: name }];
      this.select.value = id;
      // opening either shows the new module or throws, so module.ts lands only in it
      await this.open(id, true);
      await this.createFile("module.ts", moduleTs(name));
    } catch (e) { this.state.textContent = message(e); }
  }

  async newFile(): Promise<void> {
    if (!this.container) return;
    const dir = { type: "types/", aspect: "aspects/", view: "ui/" }[this.mode];
    const path = this.ask(this.tx("studio-wb-ask-path"), this.mode === "view" ? `ui/${this.container.name}.html` : `${dir}new.ts`);
    if (!path) return;
    // the same rule as the server and i3cm studio: relative, no "..", no hidden or empty parts
    if (!pathOk(path)) { this.state.textContent = this.tx("studio-wb-bad-path", { path }); return; }
    if (this.files.some((f) => f.path === path)) { this.state.textContent = this.tx("studio-wb-exists", { path }); return; }
    try { await this.createFile(path, ""); } catch (e) { this.state.textContent = this.fileError(e, []); }
  }

  /** Create a file in the module's room, link it to the module and fill it, in one order. Without a
   *  readable room of the module nothing is created. */
  async createFile(path: string, text: string): Promise<void> {
    if (!this.container) return;
    if (!this.container.room) { this.state.textContent = this.tx("studio-wb-module-no-room"); return; }
    const [ticket] = await this.upload([text]);
    const r = await this.orderWith([ticket], [
      { op: "create", ref: "f", room: this.container.room, types: { [NAMES.file]: { [NAMES.pathAttr]: path } } },
      { op: "link", reference: NAMES.reference, from: "f", to: this.container.id },
      contentOp("f", path, ticket)]);
    const id = r.created?.f;
    if (!id) throw new Error(this.tx("studio-wb-created-nothing"));
    const f: WbFile = { id, path, text, saved: text };
    this.files.push(f);
    this.files.sort((x, y) => x.path.localeCompare(y.path));
    this.edit(f);
    await this.check();
  }

  async deleteFile(): Promise<void> {
    const file = this.current;
    if (!file || !this.confirmed(this.tx("studio-wb-ask-delete", { path: file.path }))) return;
    try {
      await this.order([{ op: "delete", id: file.id }]);
      this.state.textContent = "";
      this.files = this.files.filter((f) => f !== file);
      this.current = null;
      this.edit(this.files.find((f) => modeOf(f.path) === this.mode) ?? null);
      await this.check();
    } catch (e) { this.state.textContent = this.fileError(e, [file]); }
  }

  /** Let the user pick a target in the diagram and insert `name!: Ref<Target, "end">;`. */
  async setReference(): Promise<void> {
    if (!this.current || this.editor.hasAttribute("readonly")) return;
    const name = await this.diagram.pick();
    if (!name) return;
    const local = name.split(":").pop() ?? name;
    const own = local.charAt(0).toLowerCase() + local.slice(1);
    this.editor.insert(referenceSnippet(local, own, "sources"));
  }
}

/** The text of an error for the status line. */
function message(e: unknown): string { return e instanceof Error ? e.message : String(e); }

customElements.define("studio-workbench", StudioWorkbench);
