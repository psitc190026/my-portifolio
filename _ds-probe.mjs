import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";

const SB = "https://design-system.amalitech-dev.net";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const profile = path.join(os.tmpdir(), "ds-probe-profile");

const edge = spawn(EDGE, [
  "--headless=new", "--remote-debugging-port=9224", "--disable-gpu",
  `--user-data-dir=${profile}`, "--window-size=1440,900", "about:blank"
], { stdio: "ignore" });

async function wsUrl() {
  for (let i = 0; i < 80; i++) {
    try {
      const tabs = await (await fetch("http://127.0.0.1:9224/json/list")).json();
      const p = tabs.find((t) => t.type === "page");
      if (p?.webSocketDebuggerUrl) return p.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("CDP not ready");
}

const ws = new WebSocket(await wsUrl());
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception));
  return r.result?.result?.value;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Page.enable"); await send("Runtime.enable");

async function go(storyId) {
  await send("Page.navigate", { url: `${SB}/iframe.html?id=${storyId}&viewMode=story` });
  await wait(4000);
}

const out = {};

/* ---------- 1. Token dump ---------- */
await go("components-form-attextinput--with-label");
out.tokens = await evalJs(`
  (() => {
    const names = new Set();
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule.style) for (const p of rule.style) if (p.startsWith("--at-") || p.startsWith("--color-")) names.add(p);
        if (rule.cssRules) walk(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch {} }
    for (const sheet of (document.adoptedStyleSheets || [])) { try { walk(sheet.cssRules); } catch {} }
    const cs = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    const result = {};
    for (const n of [...names].sort()) {
      const v = (cs.getPropertyValue(n) || body.getPropertyValue(n)).trim();
      if (v) result[n] = v;
    }
    return result;
  })()
`);

/* ---------- 2. Text input ---------- */
out.textInput = await evalJs(`
  (() => {
    const host = document.querySelector("at-text-input");
    if (!host) return { error: "no at-text-input", html: document.body.innerHTML.slice(0, 600) };
    const sr = host.shadowRoot;
    const pick = (el, props) => {
      if (!el) return null;
      const c = getComputedStyle(el);
      const o = {};
      for (const p of props) o[p] = c[p];
      const r = el.getBoundingClientRect();
      o._size = Math.round(r.width) + "x" + Math.round(r.height);
      return o;
    };
    const P = ["fontFamily","fontSize","fontWeight","lineHeight","color","backgroundColor",
               "paddingTop","paddingRight","paddingBottom","paddingLeft",
               "borderTopWidth","borderTopColor","borderTopLeftRadius","boxShadow","height"];
    return {
      input: pick(sr.querySelector("input"), P),
      label: pick(sr.querySelector("label"), P),
      shadowCss: [...(sr.adoptedStyleSheets||[])].length + " adopted sheets",
      outerHTML: host.outerHTML.slice(0, 300),
      shadowHTML: sr.innerHTML.replace(/\\s+/g, " ").slice(0, 900)
    };
  })()
`);

/* ---------- 3. Focus + error states ---------- */
await go("components-form-attextinput--with-error-message");
out.textInputError = await evalJs(`
  (() => {
    const host = document.querySelector("at-text-input");
    if (!host) return { error: "none" };
    const sr = host.shadowRoot;
    const i = sr.querySelector("input");
    const c = getComputedStyle(i);
    const helper = sr.querySelector("at-helpertext");
    return {
      borderColor: c.borderTopColor, color: c.color, background: c.backgroundColor,
      helper: helper ? getComputedStyle(helper.shadowRoot?.firstElementChild || helper).color : null,
      helperFont: helper ? getComputedStyle(helper.shadowRoot?.firstElementChild || helper).fontSize : null,
      shadowHTML: sr.innerHTML.replace(/\\s+/g, " ").slice(0, 700)
    };
  })()
`);

/* ---------- 4. Select ---------- */
await go("components-form-atselect--default");
out.select = await evalJs(`
  (() => {
    const host = document.querySelector("at-select");
    if (!host) return { error: "none" };
    const sr = host.shadowRoot;
    const trigger = sr.querySelector("button, [role=combobox]");
    if (!trigger) return { shadowHTML: sr.innerHTML.replace(/\\s+/g," ").slice(0,700) };
    const c = getComputedStyle(trigger);
    const r = trigger.getBoundingClientRect();
    return {
      size: Math.round(r.width) + "x" + Math.round(r.height),
      fontSize: c.fontSize, fontFamily: c.fontFamily, color: c.color,
      background: c.backgroundColor, padding: c.padding,
      border: c.borderTopWidth + " " + c.borderTopColor, radius: c.borderTopLeftRadius,
      shadowHTML: sr.innerHTML.replace(/\\s+/g," ").slice(0,700)
    };
  })()
`);

/* ---------- 5. Button ---------- */
await go("components-button-atbutton--medium");
out.button = await evalJs(`
  (() => {
    const host = document.querySelector("at-button");
    if (!host) return { error: "none" };
    const b = host.shadowRoot.querySelector("button");
    const c = getComputedStyle(b);
    const r = b.getBoundingClientRect();
    return {
      size: Math.round(r.width) + "x" + Math.round(r.height),
      fontFamily: c.fontFamily, fontSize: c.fontSize, fontWeight: c.fontWeight, lineHeight: c.lineHeight,
      color: c.color, background: c.backgroundColor,
      padding: c.paddingTop + " " + c.paddingRight + " " + c.paddingBottom + " " + c.paddingLeft,
      radius: c.borderTopLeftRadius, border: c.borderTopWidth + " " + c.borderTopColor, gap: c.gap
    };
  })()
`);

/* ---------- 6. Body/page defaults ---------- */
out.page = await evalJs(`
  (() => {
    const b = getComputedStyle(document.body);
    return { fontFamily: b.fontFamily, fontSize: b.fontSize, color: b.color, background: b.backgroundColor };
  })()
`);

fs.writeFileSync("_ds-probe.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2).slice(0, 7000));
ws.close(); edge.kill(); process.exit(0);
