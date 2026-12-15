import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../login-gallery.js", import.meta.url), "utf8");

class Element {
  constructor(tag = "div") {
    this.tag = tag; this.children = []; this.dataset = {}; this.style = { setProperty() {} };
    this.classList = { add() {}, toggle() {}, contains() {return true;} };
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) {this.children=children;}
  getContext() {return {};}
  play() {return Promise.resolve();}
  pause() {}
  prepend(child) { this.children.unshift(child); }
  addEventListener() {}
  setAttribute() {}
  querySelector(selector) {
    if (selector === "video") return this.children.find(child => child.tag === "video") || null;
    return null;
  }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [
      ...(selector.startsWith(".gallery-cover") && child.className === "gallery-cover" && (child.dataset.video || child.dataset.background) ? [child] : []),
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
    disconnect() {}
    unobserve() {}
    observe(cover) { observed.push({cover,observer:this}); }
  }
  const profiles = [
    { username:"image", background:"img/wall.png?v=123" },
    { username:"video", background:"https://example.test/video", backgroundType:"video" }
  ];
  const window = { innerWidth:700, IntersectionObserver, IwtxzBackend:{isConfigured:()=>true,listPublishedProfiles:async()=>profiles} };
  const document = { readyState:"complete", addEventListener(){}, getElementById:()=>root,
    createElement:tag=>new Element(tag), createDocumentFragment:()=>new Element(), body:new Element() };
  const context = {window,document,IntersectionObserver,MutationObserver:class {observe(){}},
    requestAnimationFrame:()=>1,localStorage:{getItem:()=>null},performance,innerWidth:700,console};
  vm.runInNewContext(source,context);
  await new Promise(resolve=>setImmediate(resolve));
  const host=root.children[0];
  assert.equal(host.children.length,0,"offscreen video should not be requested");
  const visible = observed.filter(({cover})=>cover.dataset.video).slice(0,2);
  assert.equal(visible.length,2);
  for(const {observer,cover} of [...visible,observed.find(({cover})=>cover.dataset.background)]) {
    observer.callback([{target:cover,isIntersecting:true}]);
    if(cover.dataset.video) assert.equal(cover.children[0].tag,"canvas");
    else assert.match(cover.style.backgroundImage,/wall\.png\?v=123/);
  }
  assert.equal(host.children.length,1,"duplicates share a decoder");
  assert.equal(host.children[0].src,"https://example.test/video");
  assert.equal(root.hidden,false);
});
