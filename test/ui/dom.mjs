// The frame's minimal DOM for component tests, with the four frame components the workbench
// builds on (<base-code-editor>, <base-diagram>, <base-issue-list>, <base-search-slot>), loaded from the frame's ui/
// directory in I3CM_FRAME_UI. Module code never imports them; the frame registers them for every page.
// Without I3CM_FRAME_UI the component tests skip themselves; in the CI (GITHUB_ACTIONS set) a test
// fails instead (see workbench.test.mjs).
import path from "node:path";
import { pathToFileURL } from "node:url";

export const ui = process.env.I3CM_FRAME_UI || null;
export const skip = ui ? false : "set I3CM_FRAME_UI to the frame's ui/ directory";
const frame = (...p) => pathToFileURL(path.join(ui, ...p)).href;

/** The frame's test helpers (`fakeApi`, `settle`), with the DOM installed; null without I3CM_FRAME_UI. */
export const testing = ui ? await import(frame("lib", "testing.js")) : null;

if (testing) {
  testing.installDom();
  // what the minimal DOM leaves out and the frame's components touch
  const P = HTMLElement.prototype;
  P.hasAttribute ??= function (k) { return this.attributes.has(k); };
  P.removeAttribute ??= function (k) { this.attributes.delete(k); };
  P.contains ??= function (e) { return e === this || walk(this).includes(e); };
  P.getBoundingClientRect ??= () => ({ left: 0, bottom: 0 });
  P.click ??= function () { this.dispatchEvent({ type: "click", target: this }); };
  P.focus ??= function () {};
  P.setSelectionRange ??= function () {};
  // form fields start empty, as in a browser (the editor reads its textarea before setting it)
  if (!Object.getOwnPropertyDescriptor(P, "value")) Object.defineProperty(P, "value", { get() { return this.__value ?? ""; }, set(v) { this.__value = v; }, configurable: true });
  if (!Object.getOwnPropertyDescriptor(P, "style")) Object.defineProperty(P, "style", { get() { return (this.__style ??= {}); }, configurable: true });
  globalThis.document.addEventListener ??= function () {};
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  for (const c of ["code-editor", "diagram", "issue-list", "search-slot"]) await import(frame("components", `${c}.js`));
}

/** The text of an element as shown: the minimal DOM keeps textContent from the moment of append. */
export const text = (e) => (e.localName === "style" ? "" : (e.children ?? []).map((k) => (typeof k === "object" ? text(k) : String(k))).join("") || (e.children?.length ? "" : e.textContent ?? ""));
/** All elements below e. */
export const walk = (e, out = []) => { for (const k of e.children ?? []) if (typeof k === "object") { out.push(k); walk(k, out); } return out; };
