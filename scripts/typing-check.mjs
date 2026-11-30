// Does the terminal actually type, or does each line just snap in full width?
//
// A screenshot pair proves pixels changed; it cannot tell a character-by-
// character reveal from a wipe. This reads the computed width of each line's
// clip rect over time and reports whether those widths grow progressively,
// once per character, for more than one line.
//
//   node scripts/typing-check.mjs assets/terminal.svg
//
// Read-only: it reads computed style from a page whose source we wrote. It
// never clicks, types, or decides anything.

import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connectWS } from "./ws.mjs";

const CHROME =
  process.env.CHROME_BIN ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

const svgPath = process.argv[2];
if (!svgPath) {
  console.error("usage: typing-check.mjs <in.svg>");
  process.exit(2);
}

const profile = mkdtempSync(join(tmpdir(), "typing-"));
const port = 9910 + Math.floor(Math.random() * 70);
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--disable-gpu",
    "--no-first-run",
    "--hide-scrollbars",
    "--window-size=1240,600",
    "about:blank",
  ],
  { stdio: "ignore" }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  let ws;
  for (let i = 0; i < 120; i++) {
    try {
      const j = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      if (j.webSocketDebuggerUrl) {
        ws = await connectWS(j.webSocketDebuggerUrl);
        break;
      }
    } catch {}
    await sleep(100);
  }
  await new Promise((r, j) => {
    ws.addEventListener("open", r, { once: true });
    ws.addEventListener("error", j, { once: true });
  });

  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    }
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const i = ++id;
      pending.set(i, { resolve, reject });
      ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
    });

  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, sessionId);
  await send("Runtime.enable", {}, sessionId);
  await send("Page.navigate", { url: `file://${svgPath}` }, sessionId);
  await sleep(300);

  const read = async () => {
    const { result } = await send(
      "Runtime.evaluate",
      {
        expression: `(()=>{const els=[...document.querySelectorAll('rect[class^="cr"]')];return JSON.stringify(els.slice(0,4).map(e=>+(+getComputedStyle(e).width.replace('px','')).toFixed(1)))})()`,
        returnByValue: true,
      },
      sessionId
    );
    return JSON.parse(result.value);
  };

  const samples = [];
  for (let i = 0; i < 40; i++) {
    samples.push(await read());
    await sleep(140);
  }

  const perLine = [0, 1, 2, 3].map((li) => new Set(samples.map((s) => s[li])).size);
  const first = samples.map((s) => s[0]);
  const grew = first[first.length - 1] > first[0];
  const progressive = perLine.filter((d) => d > 2).length;

  console.log(`line-0 widths: ${first.join(" → ")}`);
  console.log(`distinct widths per line: ${perLine.join(", ")}`);
  const ok = grew && progressive >= 3;
  console.log(
    ok
      ? "TYPING   progressive character reveal on 3+ lines"
      : "SNAPPING lines appear at full width — the reveal is a wipe, not typing"
  );

  ws.close();
  chrome.kill("SIGKILL");
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error("typing-check failed:", e.message);
  try {
    chrome.kill("SIGKILL");
  } catch {}
  process.exit(2);
});
