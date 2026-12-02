import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const OUT = path.join(os.tmpdir(), "wo-preview");
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(fs.readFileSync(path.join(ROOT, "work-orders-preview.html")));
});
await new Promise((r) => server.listen(8765, r));

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const edge = spawn(EDGE, [
  "--headless=new", "--remote-debugging-port=9223", "--disable-gpu",
  `--user-data-dir=${path.join(os.tmpdir(), "wo-edge-profile")}`,
  "--window-size=1440,1100", "about:blank"
], { stdio: "ignore" });

async function wsUrl() {
  for (let i = 0; i < 80; i++) {
    try {
      const tabs = await (await fetch("http://127.0.0.1:9223/json/list")).json();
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
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });

async function shot(name) {
  const r = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(r.result.data, "base64"));
}

await send("Page.navigate", { url: "http://localhost:8765/" });
await wait(3500);

/* Compare against real design-system values */
const expected = {
  inputBg: "rgb(236, 236, 235)",      // --at-color-input-bg #ECECEB
  inputBorder: "rgb(178, 188, 194)",  // --at-color-input-border #B2BCC2
  inputRadius: "8px",
  inputPadding: "12px 16px 12px 16px",
  inputFont: "14px",
  inputHeight: 46,
  labelWeight: "500",
  labelColor: "rgb(8, 40, 59)",       // --at-color-ctrl-label #08283B
  tableHeadBg: "rgb(247, 247, 247)",  // --at-color-table-head-bg #F7F7F7
  cellText: "rgb(57, 83, 98)",        // --at-color-table-cell-text #395362
  rowBorder: "rgb(230, 234, 235)",    // --at-color-table-row-border #E6EAEB
  panelBg: "rgb(253, 253, 253)",      // --at-color-panel-bg #FDFDFD
  btnBg: "rgb(8, 40, 59)",
  btnPadding: "10px 20px 10px 20px",
  btnHeight: 42,
  navActiveBg: "rgb(205, 230, 252)"   // --at-color-panel-nav-item-active #CDE6FC
};

const actual = await evalJs(`
  (() => {
    const g = (sel) => getComputedStyle(document.querySelector(sel));
    const box = (sel) => document.querySelector(sel).getBoundingClientRect();
    const inp = g("#f-type");
    const th = g(".at-table th"), td = g(".at-table td"), card = g(".at-card");
    const btn = g("#go-create"), nav = g('.at-nav-item[aria-current="page"]');
    return {
      inputBg: inp.backgroundColor,
      inputBorder: inp.borderTopColor,
      inputRadius: inp.borderTopLeftRadius,
      inputPadding: [inp.paddingTop, "16px", inp.paddingBottom, inp.paddingLeft].join(" "),
      inputFont: inp.fontSize,
      inputHeight: Math.round(box("#f-type").height),
      selectBg: g("#q").backgroundColor,
      tableHeadBg: th.backgroundColor,
      thFont: th.fontSize + " " + th.fontWeight + " " + th.textTransform,
      cellText: g(".at-table td:nth-child(2)").color,
      rowBorder: td.borderTopColor,
      panelBg: card.backgroundColor,
      btnBg: btn.backgroundColor,
      btnPadding: [btn.paddingTop, btn.paddingRight, btn.paddingBottom, btn.paddingLeft].join(" "),
      btnHeight: Math.round(box("#go-create").height),
      btnRadius: btn.borderTopLeftRadius,
      navActiveBg: nav.backgroundColor,
      labelWeight: g('.at-field > label').fontWeight,
      labelColor: g('.at-field > label').color,
      bodyFont: getComputedStyle(document.body).fontFamily.split(",")[0],
      h1Font: g("#view-list h1").fontFamily.split(",")[0],
      lucide: document.querySelectorAll("svg.lucide").length,
      overflow: document.querySelector(".at-table").scrollWidth > document.querySelector(".at-table-scroll").clientWidth
    };
  })()
`);

let fails = 0;
for (const [k, want] of Object.entries(expected)) {
  const got = actual[k];
  const ok = String(got) === String(want);
  if (!ok) { fails++; console.log(`  MISMATCH ${k}: expected ${want}, got ${got}`); }
}
console.log(fails === 0 ? "ALL DESIGN SYSTEM VALUES MATCH" : `${fails} mismatches`);
console.log("fonts:", actual.bodyFont, "/", actual.h1Font, "| lucide:", actual.lucide,
            "| th:", actual.thFont, "| selectBg:", actual.selectBg, "| table overflow:", actual.overflow);

await shot("01-list");

/* Create page */
await evalJs(`document.getElementById("go-create").click()`);
await wait(600);
await shot("02-create-page");

await evalJs(`document.querySelector('#link-kind [data-kind="incident"]').click()`);
await wait(300);
await evalJs(`(() => { const i = document.getElementById("link-q"); i.value = "INC"; i.dispatchEvent(new Event("input", {bubbles:true})); })()`);
await wait(300);
await shot("03-create-link-search");

await evalJs(`document.querySelector('#link-results button').click()`);
await wait(400);
await evalJs(`(() => {
  const t = document.getElementById("title");
  t.value = "Replace ceiling light in meeting room 1B";
  t.dispatchEvent(new Event("input", {bubbles:true}));
  const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event("change", {bubbles:true})); };
  set("type", "Repair"); set("priority", "High"); set("due", "2026-10-10");
})()`);
await wait(400);
await shot("04-create-filled");

const summary = await evalJs(`document.querySelector(".at-summary").innerText.replace(/\\n/g, " | ")`);
console.log("summary panel:", summary);

await evalJs(`document.querySelector('#create-form button[type=submit]').click()`);
await wait(700);
await shot("05-created");

/* Validation on the page */
await evalJs(`document.getElementById("go-create").click()`);
await wait(500);
await evalJs(`document.querySelector('#create-form button[type=submit]').click()`);
await wait(600);
await shot("06-validation");
const errs = await evalJs(`[...document.querySelectorAll("[data-err]")].filter(e => !e.classList.contains("is-hidden")).length`);
console.log("visible validation messages:", errs);

await evalJs(`document.querySelector('[data-goto="list"]').click()`);
await wait(400);

/* Drawer */
await evalJs(`document.querySelector('#rows tr').click()`);
await wait(500);
await shot("07-drawer");
await evalJs(`document.querySelector('#assign-toggle [data-mode="vendor"]').click()`);
await wait(400);
await evalJs(`document.querySelector('#assign-results button').click()`);
await wait(400);
await shot("08-drawer-vendor");
await evalJs(`document.getElementById("do-assign").click()`);
await wait(600);
await shot("09-assigned");

console.log(await evalJs(`
  "status: " + document.querySelector("#rows tr td:nth-child(4)").innerText +
  " | assignee: " + document.querySelector("#rows tr td:nth-child(7)").innerText.replace(/\\n/g," ")
`));

console.log("screens:", OUT);
ws.close(); edge.kill(); server.close(); process.exit(0);
