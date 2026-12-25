// The picker of the workbench (i3cm/ui/picker.ts) with the frame's search slot.
import test from "node:test";
import assert from "node:assert/strict";
import { skip, testing } from "./dom.mjs";

const { Picker, matching } = skip ? {} : await import("../../i3cm/ui/picker.ts");
const FILES = [{ id: "2", label: "types/loan.ts", mark: "● " }, { id: "1", label: "module.ts" }, { id: "3", label: "types/item.ts" }];
const shown = (p) => p.list.children.map((li) => li.textContent);
const key = (p, k, target) => { const ev = { type: "keydown", key: k, target, preventDefault() { ev.prevented = true; } }; p.panel.dispatchEvent(ev); return ev; };
const open = () => {
  const picked = [];
  const p = new Picker("File", (s) => s, (id) => picked.push(id));
  p.choices = FILES;
  p.value = "1";
  p.button.click();
  return { p, picked };
};

test("matching: every word, any order and case", { skip }, () => {
  assert.deepEqual(matching(FILES, "TS types").map((c) => c.id), ["2", "3"]);
  assert.equal(matching(FILES, "").length, 3);
  assert.equal(matching(FILES, "loan item").length, 0);
});

test("the button names the current entry; opening shows all entries by name", { skip }, () => {
  const { p } = open();
  assert.equal(p.button.getAttribute("aria-label"), "File: module.ts");
  assert.equal(p.button.getAttribute("aria-expanded"), "true");
  assert.deepEqual(shown(p), ["module.ts", "types/item.ts", "● types/loan.ts"]);
  p.value = "gone";
  assert.equal(p.button.getAttribute("aria-label"), "File: –");
  p.choices = [];
  assert.equal(p.button.disabled, true);
});

test("typing filters, the slot counts, clearing shows all again", { skip }, async () => {
  const { p } = open();
  p.slot.value = "loan";
  await testing.settle();
  assert.deepEqual(shown(p), ["● types/loan.ts"]);
  assert.equal(p.slot.count.textContent, "1 hit");
  // a list that changes while open keeps the search
  p.choices = [...FILES, { id: "4", label: "aspects/loans.ts" }];
  assert.deepEqual(shown(p), ["aspects/loans.ts", "● types/loan.ts"]);
  p.slot.value = "";
  assert.equal(shown(p).length, 4);
});

test("choosing closes and reports, but the holder decides the value; the current entry only closes", { skip }, () => {
  const { p, picked } = open();
  p.list.children[1].click();
  assert.deepEqual(picked, ["3"]);
  assert.equal(p.open, false);
  assert.equal(p.value, "1");
  p.button.click();
  p.list.children[0].click();
  assert.deepEqual(picked, ["3"]);
  assert.equal(p.open, false);
});

test("Enter in the field takes the only hit, never one of several", { skip }, async () => {
  const { p, picked } = open();
  p.slot.value = "types";
  key(p, "Enter", p.slot.input);
  assert.deepEqual(picked, []);
  p.slot.value = "item";
  assert.equal(key(p, "Enter", p.slot.input).prevented, true);
  assert.deepEqual(picked, ["3"]);
});

test("arrow keys, Enter and Escape in the list; leaving the slot or the focus closes", { skip }, () => {
  const { p, picked } = open();
  let focused = null;
  for (const e of [p.slot, p.button, ...p.list.children]) e.focus = () => { focused = e; };
  const [a, b, c] = p.list.children;
  key(p, "ArrowDown", p.slot.input); assert.equal(focused, a);
  key(p, "ArrowDown", a); assert.equal(focused, b);
  key(p, "ArrowDown", c); assert.equal(focused, c);
  key(p, "ArrowUp", a); assert.equal(focused, p.slot);
  key(p, "Escape", b); assert.equal(p.open, false); assert.equal(focused, p.button);
  p.show();
  key(p, "Enter", p.list.children[2]); assert.deepEqual(picked, ["2"]);
  p.show();
  p.slot.dispatchEvent({ type: "leave" }); assert.equal(p.open, false);
  p.show(); focused = null;
  p.root.dispatchEvent({ type: "focusout", relatedTarget: p.slot }); assert.equal(p.open, true);
  p.root.dispatchEvent({ type: "focusout", relatedTarget: null }); assert.equal(p.open, false);
  assert.equal(focused, null, "the focus stays where the user put it");
});
