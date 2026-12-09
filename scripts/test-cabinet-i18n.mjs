import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../cabinet-i18n.js", import.meta.url), "utf8");

test("cabinet language persists, updates live messages and leaves user text and login untouched", () => {
  const listeners = {};
  const storage = new Map();
  let observer;
  const makeElement = (id = "") => ({
    nodeType: 1, id, childNodes: [], attrs: new Map(),
    matches(selector) { return selector.includes(`#${this.id}`) && Boolean(this.id); },
    closest(selector) { return this.matches(selector) ? this : null; },
    hasAttribute(name) { return this.attrs.has(name); },
    getAttribute(name) { return this.attrs.get(name); },
    setAttribute(name, value) { this.attrs.set(name, value); }
  });
  const text = (element, value) => ({ nodeType: 3, nodeValue: value, parentElement: element });
  const root = makeElement();
  const heading = makeElement(); heading.attrs.set("aria-label", "Профиль");
  const headingText = text(heading, "Профиль"); heading.childNodes.push(headingText);
  const user = makeElement("descriptionEffectDemo");
  const userText = text(user, "Музыка"); user.childNodes.push(userText);
  const status = makeElement();
  const statusText = text(status, "Черновик"); status.childNodes.push(statusText);
  root.childNodes.push(heading, user, status);
  const control = {};
  const code = {};
  const telegram = {};
  const chrome = { querySelector: () => telegram, insertBefore(node, before) { assert.equal(node, control); assert.equal(before, telegram); } };
  const select = { value: "", closest: () => control, setAttribute(name, value) { this[name] = value; }, addEventListener(name, callback) { listeners[name] = callback; } };
  const document = { getElementById: id => id === "cabinetLanguage" ? select : code, querySelector: () => chrome, querySelectorAll: () => [root] };
  const localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
  class MutationObserver {
    constructor(callback) { observer = callback; }
    observe() {}
  }
  vm.runInNewContext(source, { document, localStorage, MutationObserver, Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 }, console });
  assert.equal(headingText.nodeValue, "Профиль");
  select.value = "en"; listeners.change();
  assert.equal(headingText.nodeValue, "Profile");
  assert.equal(heading.attrs.get("aria-label"), "Profile");
  assert.equal(userText.nodeValue, "Музыка");
  assert.equal(storage.get("iwtxz:cabinet-language"), "en");
  assert.equal(code.textContent, "EN");
  assert.equal(select["aria-label"], "Dashboard language");
  statusText.nodeValue = "Есть изменения";
  observer([{ type: "characterData", target: statusText }]);
  assert.equal(statusText.nodeValue, "Unsaved changes");
  select.value = "ru"; listeners.change();
  assert.equal(headingText.nodeValue, "Профиль");
  assert.equal(heading.attrs.get("aria-label"), "Профиль");
  assert.equal(statusText.nodeValue, "Есть изменения");
  assert.equal(code.textContent, "RU");
});
