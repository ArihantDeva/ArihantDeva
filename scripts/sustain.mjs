// Does the motion actually sustain?
//
// Two screenshots a second apart only prove *something* moved once. A one-shot
// entrance animation passes that test and then sits still for the rest of the
// visit, which is exactly the failure we are trying to catch. This keeps one
// page open and samples it repeatedly across a full animation cycle, then
// reports how many distinct frames it saw and how far apart they were.
//
//   node scripts/sustain.mjs assets/terminal.svg [samples] [intervalMs]
//
// A good ambient loop shows distinct frames at every sample. A one-shot shows
// two frames and then repeats the second forever.

import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { connectWS } from "./ws.mjs";

const CHROME =
  process.env.CHROME_BIN ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

const [, , svgPath, samplesArg, intervalArg] = process.argv;
if (!svgPath) {
  console.error("usage: sustain.mjs <in.svg> [samples] [intervalMs]");
  process.exit(2);
}
const samples = Number(samplesArg || 12);
const interval = Number(intervalArg || 900);

const profile = mkdtempSync(join(tmpdir(), "svgSus-"));
const port = 9700 + Math.floor(Math.random() * 250);

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    // A throwaway profile in a temp dir, driven over CDP for a few hundred
    // milliseconds, so the sandbox buys nothing here and its absence is what
    // makes this run in CI. Chrome's own sandbox needs a setuid helper and a
    // writable /dev/shm, neither of which a container job reliably has: without
    // these flags it dies with SIGTRAP before binding a port.
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--disable-extensions",
    "--disable-sync",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--window-size=1240,600",
    "about:blank",
  ],
  { stdio: ["ignore", "pipe", "pipe"] }
);

// Chrome's own output is the only evidence for why it never bound a port, so it
// is kept and reported instead of discarded. A bare "did not expose a debugger"
// is unactionable: the usual causes are a missing shared library, a sandbox
// refusal, or a binary that is a wrapper script rather than the browser.
let chromeLog = "";
chrome.stdout.on("data", (b) => {
  chromeLog += b.toString();
});
chrome.stderr.on("data", (b) => {
  chromeLog += b.toString();
});
let chromeExit = null;
chrome.on("exit", (code, sig) => {
  chromeExit = { code, sig };
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function chromeTail() {
  return chromeLog.split("\n").filter(Boolean).slice(-12).join("\n");
}

async function wsUrl() {
  for (let i = 0; i < 120; i++) {
    if (chromeExit) {
      throw new Error(
        `chrome exited early (code ${chromeExit.code}, signal ${chromeExit.sig})\n` +
          `binary: ${CHROME}\n${chromeTail()}`
      );
    }
    try {
      const j = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl;
    } catch {}
    await sleep(100);
  }
  throw new Error(
    `chrome did not expose a debugger on port ${port} after 12s\n` +
      `binary: ${CHROME}\n${chromeTail()}`
  );
}

async function main() {
  const ws = await connectWS(await wsUrl());
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });

  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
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
  await send(
    "Emulation.setDeviceMetricsOverride",
    { width: 1240, height: 620, deviceScaleFactor: 1, mobile: false },
    sessionId
  );
  await send("Page.navigate", { url: `file://${svgPath}` }, sessionId);
  await sleep(500);

  const frames = [];
  for (let i = 0; i < samples; i++) {
    const { data } = await send(
      "Page.captureScreenshot",
      { format: "png", captureBeyondViewport: true },
      sessionId
    );
    const buf = Buffer.from(data, "base64");
    frames.push(createHash("sha256").update(buf).digest("hex").slice(0, 12));
    if (i === 0) writeFileSync("/tmp/sustain-first.png", buf);
    await sleep(interval);
  }

  const distinct = new Set(frames).size;

  // How many of the consecutive pairs differ? A one-shot stalls at 1.
  let transitions = 0;
  for (let i = 1; i < frames.length; i++) if (frames[i] !== frames[i - 1]) transitions++;

  // Still-animating count at the end of the window.
  const { result } = await send(
    "Runtime.evaluate",
    {
      expression: `JSON.stringify({running:(document.getAnimations?document.getAnimations().filter(a=>a.playState==='running').length:0)})`,
      returnByValue: true,
    },
    sessionId
  );

  const name = svgPath.split("/").pop();
  const verdict =
    distinct >= Math.ceil(samples * 0.7)
      ? "SUSTAINED"
      : distinct >= 2
        ? "PARTIAL"
        : "STATIC";

  console.log(
    `${name.padEnd(22)} ${verdict.padEnd(10)} ${distinct}/${samples} distinct frames, ` +
      `${transitions}/${samples - 1} transitions, ${JSON.parse(result.value).running} still running`
  );

  ws.close();
  chrome.kill("SIGKILL");
  process.exit(verdict === "SUSTAINED" ? 0 : 1);
}

main().catch((e) => {
  console.error("sustain failed:", e.message);
  try {
    chrome.kill("SIGKILL");
  } catch {}
  process.exit(2);
});
