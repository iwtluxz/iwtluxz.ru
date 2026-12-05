import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../login-gallery.js", import.meta.url), "utf8");

class Element {
  constructor(tag = "div") {
    this.tag = tag; this.children = []; this.dataset = {}; this.style = { setProperty() {} };
    this.classList = { add() {}, toggle() {} };
  }
  append(...children) { this.children.push(...children); }
  prepend(child) { this.children.unshift(child); }
  addEventListener() {}
  setAttribute() {}
  querySelector(selector) {
    if (selector === "video") return this.children.find(child => child.tag === "video") || null;
    return null;
  }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [
      ...(selector === ".gallery-cover[data-video]" && child.className === "gallery-cover" && child.dataset.video ? [child] : []),
      ...child.querySelectorAll(selector)
    ]);
  }
  cloneNode() {
    const clone = new Element(this.tag);
    clone.className = this.className;
    clone.dataset = { ...this.dataset };
    clone.style.backgroundImage = this.style.backgroundImage;
    clone.children = this.children.map(child => child.cloneNode(true));
    return clone;
  }
}

test("gallery displays versioned images and lazily loads video backgrounds", async () => {
  const rows = new Element(), button = new Element(), root = new Element();
  root.querySelector = selector => selector === "[data-gallery-rows]" ? rows : button;
  const observed = [];
  class IntersectionObserver {
    constructor(callback) { this.callback = callback; }
    observe(cover) { observed.push(cover); this.callback([{ target: cover, isIntersecting: true }]); }
  }
  const profiles = [
    { username: "image", publicUrl: "/image", background: "img/wall.png?v=123" },
    { username: "video", publicUrl: "/video", background: "https://example.test/video", backgroundType: "video" }
  ];
  const window = { innerWidth: 700, IntersectionObserver, IwtxzBackend: { isConfigured: () => true, listPublishedProfiles: async () => profiles } };
  const document = { readyState: "complete", getElementById: () => root, createElement: tag => new Element(tag), body: new Element() };
  vm.runInNewContext(source, { window, document, IntersectionObserver, localStorage: { getItem: () => null }, console });
  await new Promise(resolve => setImmediate(resolve));
  const cards = rows.children.flatMap(track => track.children.flatMap(group => group.children));
  const image = cards.find(card => card.href === "/image");
  assert.match(image.children[0].style.backgroundImage, /wall\.png\?v=123/);
  assert.ok(observed.length > 0);
  for (const cover of observed) {
    assert.equal(cover.children.length, 1);
    assert.equal(cover.children[0].src, "https://example.test/video");
  }
  assert.equal(root.hidden, false);
});
