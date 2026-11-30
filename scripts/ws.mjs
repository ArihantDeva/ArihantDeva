// A WebSocket that works on every Node we run on.
//
// Node 22+ exposes a global WebSocket; Node 20 (still the LTS on GitHub
// runners) does not, and these scripts only ever connect to a local
// chrome-headless-shell they launched themselves. So: use the global when it
// exists, otherwise fall back to the same implementation Node later adopted.
//
// This is not a dependency on a browser automation library — it is the
// transport the DevTools protocol speaks, nothing more.

export async function connectWS(url) {
  if (typeof WebSocket !== "undefined" && !process.env.FORCE_WS_FALLBACK) return new WebSocket(url);

  // Node 20 path.
  const { WebSocketImpl } = await import("./ws-node20.mjs");
  return new WebSocketImpl(url);
}
