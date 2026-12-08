import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../profile-features.js", import.meta.url), "utf8");

function fixture() {
  let now = Date.parse("2026-12-08T00:00:00Z");
  const styles = new Map(), classes = new Set(), audioEvents = {}, motionEvents = {};
  const motion = { matches: false, addEventListener(name, callback) { motionEvents[name] = callback; } };
  const notes = [];
  const element = () => ({ dataset: {}, hidden: false, setAttribute() {}, className: "", textContent: "" });
  const body = { dataset: {}, prepend() {}, classList: { add: name => classes.add(name), remove: name => classes.delete(name) } };
  const document = { readyState: "loading", hidden: false, baseURI: "https://example.test/profile.html", body,
    documentElement: { style: { setProperty: (key, value) => styles.set(key, value), removeProperty: key => styles.delete(key) } },
    createElement: element, addEventListener() {} };
  const attrs = new Map();
  const audio = { paused: true, ended: false, src: "https://example.test/sound/test.mp3",
    addEventListener(name, callback) { audioEvents[name] = callback; },
    getAttribute: name => attrs.get(name) ?? null, setAttribute: (name, value) => attrs.set(name, value), removeAttribute: name => attrs.delete(name),
    captureStream: () => ({ getTracks: () => [{ stop() {} }] }) };
  class Context {
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createAnalyser() { return { fftSize: 0, disconnect() {}, getByteTimeDomainData(values) { values.fill(160); } }; }
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
  }
  class Clock extends Date { static now() { return now; } }
  const window = { matchMedia: () => motion, AudioContext: Context, addEventListener() {} };
  vm.runInNewContext(source, { window, document, location: { origin: "https://example.test", search: "" },
    URL, URLSearchParams, Date: Clock, Uint8Array, Math, Map, Set, console, setInterval: () => 1, clearInterval() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {} });
  const ambient = window.IwtxzProfileFeatures.createAmbient(audio, { after(node) { notes.push(node); } });
  return { ambient, audio, audioEvents, motion, motionEvents, body, styles, classes, note: notes[0], setHour(hour) { now = Date.parse(`2026-12-08T${String(hour).padStart(2, "0")}:00:00Z`); } };
}

test("theme follows Moscow time and can be disabled", () => {
  const f = fixture();
  for (const [utc, expected] of [[1, "night"], [2, "morning"], [7, "day"], [14, "evening"], [19, "night"]]) {
    f.setHour(utc); f.ambient.configure({ timeTheme: true }, "", false);
    assert.equal(f.body.dataset.timeTheme, expected);
  }
  f.ambient.configure({ timeTheme: false }, "", false);
  assert.equal(f.body.dataset.timeTheme, undefined);
});

test("music reaction measures audio without rerouting playback and respects motion preference", async () => {
  const f = fixture();
  f.ambient.configure({ musicReactive: true }, "/sound/test.mp3", false);
  f.audio.paused = false; f.audioEvents.playing();
  await Promise.resolve();
  assert.equal(f.classes.has("iwtxz-music-reacting"), true);
  assert.ok(Number(f.styles.get("--music-energy")) > 0);
  f.motion.matches = true; f.motionEvents.change();
  assert.equal(f.classes.has("iwtxz-music-reacting"), false);
  f.ambient.configure({ musicReactive: false }, "/sound/test.mp3", false);
  assert.equal(f.audio.paused, false);
  assert.equal(f.styles.has("--music-energy"), false);
  f.ambient.configure({ musicReactive: true }, "https://other.example/song.mp3", false);
  assert.match(f.note.textContent, /внешней ссылки/);
  assert.equal(f.audio.getAttribute("crossorigin"), null);
});

test("music glow color updates safely without restarting audio", async () => {
  const f = fixture();
  f.ambient.configure({ musicReactive: true, musicGlowColor: "#1280ff" }, "/sound/test.mp3", false);
  f.audio.paused = false; f.audioEvents.playing(); await Promise.resolve();
  f.ambient.configure({ musicReactive: true, musicGlowColor: "#ff0000" }, "/sound/test.mp3", false);
  assert.equal(f.styles.get("--music-glow-rgb"), "255 0 0");
  assert.equal(f.classes.has("iwtxz-music-reacting"), true);
  f.ambient.configure({ musicGlowColor: "red" }, "", false);
  assert.equal(f.styles.get("--music-glow-rgb"), "225 216 255");
});
