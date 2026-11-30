// Push the browser straight over the DevTools protocol and take two screenshots
// of the same SVG, a couple of seconds apart. If the animation is really
// running, the two images differ; if the CSS parsed but never played, they are
// byte-identical.
//
//   node scripts/capture.mjs <in.svg> <outA.png> <outB.png> [delayMs]
//
// No Playwright, no browser-agent: this only reads pixels from a page whose
// source we wrote, and the browser is launched headless with a disposable
// profile on its own port, so no other browser is ever touched.

import { spawn } from "node:child_process";
import { writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { connectWS } from "./ws.mjs";

const CHROME =
  process.env.CHROME_BIN ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

const [, , svgPath, outA, outB, delayArg] = process.argv;
if (!svgPath || !outA || !outB) {
  console.error("usage: capture.mjs <in.svg> <outA.png> <outB.png> [delayMs]");
  process.exit(2);
}
if (!existsSync(CHROME)) {
  console.error(`chrome-headless-shell not found at ${CHROME}`);
  process.exit(2);
}

const delay = Number(delayArg || 2200);
const profile = mkdtempSync(join(tmpdir(), "svgcap-"));
const port = 9300 + Math.floor(Math.random() * 400);

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--disable-extensions",
    "--disable-sync",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    "--force-device-scale-factor=2",
    "--window-size=1240,600",
    "about:blank",
  ],
  { stdio: ["ignore", "pipe", "pipe"] }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wsUrl() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      const j = await res.json();
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl;
    } catch {}
    await sleep(100);
  }
  throw new Error("chrome did not expose a debugger");
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function connect(url) {
  const ws = await connectWS(url);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });
  return new CDP(ws);
}

async function shot(cdp, path) {
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
  });
  const buf = Buffer.from(data, "base64");
  writeFileSync(path, buf);
  return createHash("sha256").update(buf).digest("hex").slice(0, 16);
}

function cleanup() {
  try {
    chrome.kill("SIGKILL");
  } catch {}
}

const main = async () => {
  const url = await wsUrl();
  const browser = await connect(url);

  // A fresh target, so about:blank is not reused with a stale profile.
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await browser.send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });

  // Flattened sessions: every command is tagged with the session it belongs to.
  const sess = {
    send(method, params = {}) {
      const id = ++browser.id;
      return new Promise((resolve, reject) => {
        browser.pending.set(id, { resolve, reject });
        browser.ws.send(JSON.stringify({ id, method, params, sessionId }));
      });
    },
  };

  await sess.send("Page.enable");
  await sess.send("Runtime.enable");
  await sess.send("Emulation.setDeviceMetricsOverride", {
    width: 1240,
    height: 620,
    deviceScaleFactor: 2,
    mobile: false,
  });

  const fileUrl = `file://${svgPath}`;
  await sess.send("Page.navigate", { url: fileUrl });
  await sleep(700); // let the entrance animations start

  const hashA = await shot(sess, outA);
  await sleep(delay);
  const hashB = await shot(sess, outB);

  // How many elements are actually animating right now?
  const { result } = await sess.send("Runtime.evaluate", {
    expression: `(() => {
      const anims = document.getAnimations ? document.getAnimations() : [];
      return JSON.stringify({
        running: anims.filter(a => a.playState === 'running').length,
        names: [...new Set(anims.map(a => a.animationName || (a.effect && a.effect.getKeyframes && 'kf') || '?'))].slice(0, 8)
      });
    })()`,
    returnByValue: true,
  });

  const info = JSON.parse(result.value || "{}");
  const moving = hashA !== hashB;

  console.log(
    JSON.stringify({
      svg: svgPath.split("/").pop(),
      frameA: hashA,
      frameB: hashB,
      changed: moving,
      runningAnimations: info.running ?? 0,
    })
  );

  browser.ws.close();
  cleanup();

  // Exit code encodes the verdict so the shell can gate on it.
  process.exit(moving ? 0 : 1);
};

main().catch((e) => {
  console.error("capture failed:", e.message);
  cleanup();
  process.exit(2);
});
