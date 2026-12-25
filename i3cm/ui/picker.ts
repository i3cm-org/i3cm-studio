// A choice with a search field, for the module and the file open in the workbench: a button with the
// current entry and below it, while open, the frame's <base-search-slot> above the list.
import { el } from "@i3cm/ui";

/** One entry: `label` is shown, sorted and searched; `mark` is only shown, before the label. */
export interface Choice { id: string; label: string; mark?: string }

/** The part of the frame's <base-search-slot> used here (registered by the frame for every page). */
interface SearchSlot extends HTMLElement {
  search: (text: string) => Promise<{ items: Choice[]; more: boolean }>;
  t: (key: string) => string;
  min: number;
  delay: number;
  value: string;
  report: (count: { n: number }) => void;
}

/** The width of the open panel (as in the workbench's style) and the height it needs, in pixels. */
const WIDTH = 320, HEIGHT = 320;

/** The entries whose label contains every word of `text`, in any order and case. */
export function matching(choices: Choice[], text: string): Choice[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return choices.filter((c) => { const label = c.label.toLowerCase(); return words.every((w) => label.includes(w)); });
}

/**
 * The picker. The entries are all here already, so it searches them itself, from the first
 * character on. Choosing calls `onpick` and changes nothing else: the holder sets `value` once the
 * entry is open. Keys: arrow down goes from the field into the list, Enter in the field takes the
 * only hit, Escape clears the text and then closes; in the list the arrows, Home and End move, Enter
 * and the space bar choose.
 */
export class Picker {
  readonly root: HTMLElement;
  readonly button: HTMLButtonElement;
  readonly panel: HTMLElement;
  readonly slot: SearchSlot;
  readonly list: HTMLElement;
  readonly #label: string;
  readonly #onpick: (id: string) => void;
  #choices: Choice[] = [];
  #value = "";
  /** The list is being replaced: the focus its entry loses is given back, so it closes nothing. */
  #rendering = false;
  /** While open: scrolling or resizing the window would part the panel from its button. */
  #moved = (ev: Event): void => { if (!(ev.target instanceof Node && this.panel.contains(ev.target))) this.close(false); };

  /** `label` names the picker; `t` translates the slot's texts. */
  constructor(label: string, t: (key: string) => string, onpick: (id: string) => void) {
    this.#label = label;
    this.#onpick = onpick;
    this.button = el("button", { type: "button", class: "studio-wb-select studio-wb-pick", "aria-haspopup": "dialog",
      // the focus stays where it is: a browser that gives a clicked button none would close and open again
      onmousedown: (ev) => ev.preventDefault(),
      onclick: () => (this.open ? this.close() : this.show()) }) as HTMLButtonElement;
    this.slot = el("base-search-slot", { label }) as SearchSlot;
    this.slot.t = t;
    this.slot.min = 1;
    this.slot.delay = 0;
    this.slot.search = async (text) => ({ items: this.render(text), more: false });
    this.slot.addEventListener("clear", () => this.render(""));
    this.slot.addEventListener("leave", () => this.close());
    this.list = el("ul", { class: "studio-wb-options", role: "listbox", "aria-label": label, tabindex: "-1" });
    this.panel = el("div", { class: "studio-wb-panel", role: "dialog", "aria-label": label, tabindex: "-1" }, this.slot, this.list);
    this.panel.hidden = true;
    this.root = el("span", { class: "studio-wb-picker", onkeydown: (ev) => this.key(ev as KeyboardEvent),
      // the focus went elsewhere (a click or Tab): close, and leave it there
      onfocusout: (ev) => { if (this.open && !this.#rendering && !this.root.contains((ev as FocusEvent).relatedTarget as Node | null)) this.close(false); } },
    this.button, this.panel);
    this.face();
  }

  get open(): boolean { return !this.panel.hidden; }
  get choices(): Choice[] { return this.#choices; }
  /** The entries, in any order; the picker sorts them by label. */
  set choices(list: Choice[]) {
    this.#choices = [...list].sort((x, y) => x.label.localeCompare(y.label));
    this.face();
    if (!this.open) return;
    if (!this.#choices.length) { this.close(); return; }
    const n = this.render(this.slot.value).length;
    if (this.slot.value.trim()) this.slot.report({ n });
  }
  /** The id of the current entry, empty for none. */
  get value(): string { return this.#value; }
  set value(id: string) { this.#value = id; this.face(); }

  /** The button: the current entry, a dash without one. */
  private face(): void {
    const c = this.#choices.find((x) => x.id === this.#value);
    const text = c ? (c.mark ?? "") + c.label : "–";
    this.button.replaceChildren(el("span", { class: "studio-wb-pick-text" }, text), el("span", { "aria-hidden": "true" }, "▾"));
    this.button.setAttribute("aria-label", `${this.#label}: ${text}`);
    this.button.setAttribute("aria-expanded", String(this.open));
    this.button.disabled = !this.#choices.length;
  }

  show(): void {
    // fixed to the window, so the columns of the workbench do not cut it off; above the button where
    // there is more room, and never beyond the right edge
    const at = this.button.getBoundingClientRect(), { innerWidth: w, innerHeight: h } = globalThis;
    const above = h - at.bottom < HEIGHT && at.top > h - at.bottom;
    this.panel.style.left = `${Math.max(0, Math.min(at.left, w - WIDTH - 8))}px`;
    this.panel.style.top = above ? "auto" : `${at.bottom + 2}px`;
    this.panel.style.bottom = above ? `${h - at.top + 2}px` : "auto";
    globalThis.addEventListener?.("scroll", this.#moved, true);
    globalThis.addEventListener?.("resize", this.#moved);
    this.panel.hidden = false;
    this.slot.value = "";
    this.render("");
    this.face();
    this.slot.focus();
  }

  close(back = true): void {
    globalThis.removeEventListener?.("scroll", this.#moved, true);
    globalThis.removeEventListener?.("resize", this.#moved);
    this.panel.hidden = true;
    this.face();
    if (back) this.button.focus();
  }

  private render(text: string): Choice[] {
    const hits = matching(this.#choices, text);
    const at = ([...this.list.children] as Element[]).indexOf(document.activeElement as Element);
    this.#rendering = true;
    this.list.replaceChildren(...hits.map((c) => el("li", { role: "option", tabindex: "-1", "aria-selected": String(c.id === this.#value),
      onclick: () => this.pick(c.id) }, (c.mark ?? "") + c.label)));
    if (at >= 0) ((this.list.children[Math.min(at, hits.length - 1)] as HTMLElement | undefined) ?? this.slot).focus();
    this.#rendering = false;
    return hits;
  }

  private pick(id: string): void {
    this.close();
    if (id !== this.#value) this.#onpick(id);
  }

  private key(ev: KeyboardEvent): void {
    // keys of an input method that is still composing belong to it (Safari tells it by the key code only)
    if (!this.open || ev.isComposing || ev.keyCode === 229) return;
    const items = [...this.list.children] as HTMLElement[];
    const at = items.indexOf(ev.target as HTMLElement);
    const go = (to: HTMLElement | undefined) => { ev.preventDefault(); to?.focus(); };
    if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); this.close(); }
    else if (ev.key === "ArrowDown") go(items[Math.min(at + 1, items.length - 1)]);
    else if (at >= 0) {
      if (ev.key === "ArrowUp") go(items[at - 1] ?? this.slot);
      else if (ev.key === "Home") go(items[0]);
      else if (ev.key === "End") go(items[items.length - 1]);
      else if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); items[at].click(); }
    } else if (ev.key === "Enter" && ev.target !== this.button) {
      const hits = matching(this.#choices, this.slot.value);
      if (hits.length === 1) { ev.preventDefault(); this.pick(hits[0].id); }
    }
  }
}
