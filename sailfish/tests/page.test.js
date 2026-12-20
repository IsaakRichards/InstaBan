// Tests the page side (rules.js, sailfish.js and the shared inject.js) in jsdom.
//
//     npm install --no-save jsdom && node --test sailfish/tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");

const ROOT = path.join(__dirname, "..");
const rulesText = fs.readFileSync(path.join(ROOT, "qml/web/rules.js"), "utf8").replace(/^\.pragma library.*$/m, "");
const sailfishText = fs.readFileSync(path.join(ROOT, "qml/web/sailfish.js"), "utf8");
const injectText = fs.readFileSync(path.join(ROOT, "../app/src/main/assets/inject.js"), "utf8");

const Rules = {};
vm.runInNewContext(rulesText + "\nthis.route = route; this.sharedKey = sharedKey; this.INBOX = INBOX;", Rules);

// Same as Scripts.compose in qml/web/Scripts.qml.
function compose(mode, lockedKey) {
  return "(function(){var r=document.documentElement;" +
    "if(!r||r.getAttribute('data-instaban'))return;r.setAttribute('data-instaban','1');" +
    "window.__instabanMode=" + JSON.stringify(mode) + ";" +
    "window.__instabanLocked=" + JSON.stringify(lockedKey || "") + ";\n" +
    rulesText + "\n" + sailfishText + "\n" + injectText + "\n})();";
}

test("compose matches Scripts.qml", () => {
  const qml = fs.readFileSync(path.join(ROOT, "qml/web/Scripts.qml"), "utf8");
  assert.ok(qml.includes(`"if(!r||r.getAttribute('data-instaban'))return;r.setAttribute('data-instaban','1');"`));
  assert.ok(qml.includes('rules + "\\n" + sailfish + "\\n" + inject + "\\n})();"'));
});

const IG = "https://www.instagram.com";
const cases = [
  // [url, mode, lockedKey, action, target]
  [IG + "/direct/inbox/", "main", "", "allow"],
  [IG + "/direct/t/123/", "main", "", "allow"],
  [IG + "/accounts/activity/", "main", "", "allow"],
  [IG + "/accounts/login/?next=/", "main", "", "allow"],
  ["https://www.facebook.com/login/", "main", "", "allow"],
  ["about:blank", "main", "", "allow"],
  [IG + "/", "main", "", "inbox"],
  [IG, "main", "", "inbox"],
  [IG + "/explore/", "main", "", "blocked"],
  [IG + "/reels/", "main", "", "blocked"],
  [IG + "/someone/", "main", "", "blocked"],
  ["https://help.instagram.com/x", "main", "", "blocked"],
  [IG + "/reel/ABC/", "main", "", "viewer", IG + "/reel/ABC/"],
  [IG + "/someone/p/XYZ/", "main", "", "viewer", IG + "/someone/p/XYZ/"],
  [IG + "/stories/friend/123/", "main", "", "viewer", IG + "/stories/friend/123/"],
  ["https://l.instagram.com/?u=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1&e=x", "main", "", "external", "https://example.com/a?b=1"],
  ["https://l.instagram.com/?u=javascript%3Aalert(1)", "main", "", "blocked"],
  ["https://example.com/", "main", "", "external", "https://example.com/"],
  ["instagram://user?username=x", "main", "", "ignore"],
  ["intent://x#Intent;end", "main", "", "ignore"],
  [IG + "/reel/ABC/", "viewer", "reel/ABC", "allow"],
  [IG + "/reels/ABC/", "viewer", "reel/ABC", "allow"],
  [IG + "/reel/ABC/liked_by/", "viewer", "reel/ABC", "doom"],
  [IG + "/p/ABC/comments/", "viewer", "p/ABC", "doom"],
  [IG + "/reel/DEF/", "viewer", "reel/ABC", "doom"],
  [IG + "/stories/friend/124/", "viewer", "stories/friend/123", "doom"],
  [IG + "/someone/", "viewer", "reel/ABC", "doom"],
  [IG + "/direct/t/1/", "viewer", "reel/ABC", "close"],
  [IG + "/accounts/login/", "viewer", "reel/ABC", "allow"],
  ["https://example.com/", "viewer", "reel/ABC", "external", "https://example.com/"],
];

test("route() matches the Android wall", () => {
  for (const [url, mode, key, action, target] of cases) {
    const r = Rules.route(url, mode, key);
    assert.strictEqual(r.action, action, `${mode} ${url}`);
    if (target !== undefined) assert.strictEqual(r.target, target, `target for ${url}`);
  }
  assert.strictEqual(Rules.sharedKey(IG + "/reels/ABC/"), "reel/ABC");
  assert.strictEqual(Rules.sharedKey("https://example.com/reel/ABC/"), "");
});

function page(url, mode, lockedKey, body) {
  const dom = new JSDOM(`<!DOCTYPE html><html><head></head><body>${body || ""}</body></html>`,
    { url, runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.Element.prototype.scrollIntoView = function () {};
  w.document.elementFromPoint = () => w.document.body;
  const sent = [];
  w.document.addEventListener("instaban:msg", (e) => sent.push(JSON.parse(e.detail)));
  const script = compose(mode, lockedKey);
  w.eval(script);
  w.eval(script); // a second injection must not install twice
  return { w, d: w.document, sent };
}

function place(el, left, top, width, height) {
  el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height });
}

function click(w, el) {
  const e = new w.MouseEvent("click", { bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e.defaultPrevented;
}

function key(w, k, target) {
  const e = new w.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
  (target || w.document.body).dispatchEvent(e);
  return e.defaultPrevented;
}

test("bridge and link wall", () => {
  const { w, d, sent } = page(IG + "/direct/t/1/", "main", "",
    '<a id="ex" href="/explore/">x</a><a id="chat" href="/direct/t/2/">c</a>' +
    '<a id="reel" href="/reel/ABC/">r</a><a id="out" href="https://l.instagram.com/?u=https%3A%2F%2Fexample.com%2F">o</a>' +
    '<a id="app" href="instagram://x">a</a>');
  w.InstaBan.doom();
  assert.deepStrictEqual(sent.splice(0), [{ fn: "doom" }]);

  assert.ok(click(w, d.getElementById("ex")));
  assert.deepStrictEqual(sent.splice(0), [{ fn: "blocked" }]);
  assert.ok(!click(w, d.getElementById("chat")));
  assert.deepStrictEqual(sent.splice(0), []);
  assert.ok(click(w, d.getElementById("reel")));
  assert.deepStrictEqual(sent.splice(0), [{ fn: "openShared", url: IG + "/reel/ABC/" }]);
  assert.ok(click(w, d.getElementById("out")));
  assert.deepStrictEqual(sent.splice(0), [{ fn: "open", url: "https://example.com/" }]);
  assert.ok(click(w, d.getElementById("app")));
  assert.deepStrictEqual(sent.splice(0), []);
  assert.ok(d.getElementById("instaban-style"), "inject.js ran");
});

test("viewer link wall", () => {
  const { w, d, sent } = page(IG + "/reel/ABC/", "viewer", "reel/ABC",
    '<a id="next" href="/reel/DEF/">n</a><a id="dm" href="/direct/inbox/">d</a>');
  assert.ok(click(w, d.getElementById("next")));
  assert.deepStrictEqual(sent.splice(0), [{ fn: "doom" }]);
  assert.ok(click(w, d.getElementById("dm")));
  assert.deepStrictEqual(sent.splice(0), [{ fn: "back" }]);
});

test("d-pad moves, taps and goes back", () => {
  const { w, d, sent } = page(IG + "/direct/inbox/", "main", "",
    '<button id="a">A</button><button id="b">B</button><button id="c">C</button><input id="t">');
  place(d.getElementById("a"), 10, 10, 300, 60);
  place(d.getElementById("b"), 10, 100, 300, 60);
  place(d.getElementById("c"), 400, 100, 200, 60);
  place(d.getElementById("t"), 10, 300, 300, 50);
  let clicked = "";
  for (const id of ["a", "b", "c"]) d.getElementById(id).addEventListener("click", () => { clicked = id; });
  const ringed = () => ["a", "b", "c", "t"].filter((id) => d.getElementById(id).style.outline);

  assert.ok(key(w, "ArrowDown"));
  assert.deepStrictEqual(ringed(), ["a"]);
  key(w, "ArrowDown");
  assert.deepStrictEqual(ringed(), ["b"]);
  key(w, "ArrowRight");
  assert.deepStrictEqual(ringed(), ["c"]);
  key(w, "ArrowLeft");
  assert.deepStrictEqual(ringed(), ["b"]);
  assert.ok(key(w, "Enter"));
  assert.strictEqual(clicked, "b");

  key(w, "ArrowDown");
  assert.deepStrictEqual(ringed(), ["t"]);
  key(w, "Enter");
  assert.strictEqual(d.activeElement.id, "t", "OK on a text box starts typing");
  assert.ok(!key(w, "ArrowLeft", d.activeElement), "left/right stay in the text");
  assert.ok(!key(w, "Backspace", d.activeElement), "backspace deletes text");
  assert.deepStrictEqual(sent.splice(0), []);
  key(w, "ArrowUp", d.activeElement);
  assert.notStrictEqual(d.activeElement.id, "t", "up leaves the box");
  assert.deepStrictEqual(ringed(), ["b"]);

  assert.ok(key(w, "Backspace"));
  assert.deepStrictEqual(sent.splice(0), [{ fn: "back" }]);
  key(w, "2");
  assert.deepStrictEqual(sent.splice(0), [{ fn: "go", where: "activity" }]);
});
