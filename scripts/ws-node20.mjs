// Minimal RFC6455 client, used only when Node has no global WebSocket (Node 20,
// still the LTS on GitHub Actions runners).
//
// Handles exactly what the DevTools protocol needs over ws://localhost: text
// frames, client masking, fragmentation, ping/pong, close. No TLS, no
// extensions, no compression — the peer is always a local debugger that these
// scripts launched themselves.

import { createHash, randomBytes } from "node:crypto";
import { connect } from "node:net";
import { EventEmitter } from "node:events";

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const FIN = 0x80;
const OP_TEXT = 0x1;
const OP_CLOSE = 0x8;
const OP_PING = 0x9;
const OP_PONG = 0xa;

function buildFrame(opcode, payload, { fin = true } = {}) {
  const len = payload.length;
  let head;

  if (len < 126) {
    head = Buffer.alloc(2 + 4);
    head[1] = 0x80 | len;
  } else if (len < 65536) {
    head = Buffer.alloc(4 + 4);
    head[1] = 0x80 | 126;
    head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10 + 4);
    head[1] = 0x80 | 127;
    head.writeBigUInt64BE(BigInt(len), 2);
  }

  head[0] = (fin ? FIN : 0) | opcode;

  const maskOff = head.length - 4;
  const mask = randomBytes(4);
  mask.copy(head, maskOff);

  const body = Buffer.from(payload);
  for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3];

  return Buffer.concat([head, body]);
}

export class WebSocketImpl extends EventEmitter {
  constructor(url) {
    super();
    this.readyState = 0; // CONNECTING (mirrors browser WebSocket)
    this._buf = Buffer.alloc(0);
    this._frag = null;
    this._closed = false;

    const u = new URL(url);
    const key = randomBytes(16).toString("base64");

    const sock = connect({ host: u.hostname, port: Number(u.port || 80) });
    this._sock = sock;

    sock.on("connect", () => {
      sock.write(
        `GET ${u.pathname || "/"}${u.search} HTTP/1.1\r\n` +
          `Host: ${u.host}\r\n` +
          `Upgrade: websocket\r\n` +
          `Connection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${key}\r\n` +
          `Sec-WebSocket-Version: 13\r\n\r\n`
      );
    });

    sock.on("error", (err) => {
      this.readyState = 3;
      this.emit("error", err);
    });

    sock.on("close", () => {
      this.readyState = 3;
      if (!this._closed) {
        this._closed = true;
        this.emit("close");
      }
    });

    let handshaken = false;
    sock.on("data", (chunk) => {
      this._buf = Buffer.concat([this._buf, chunk]);

      if (!handshaken) {
        const end = this._buf.indexOf("\r\n\r\n");
        if (end === -1) return;

        const head = this._buf.subarray(0, end).toString("latin1");
        this._buf = this._buf.subarray(end + 4);

        const status = head.split("\r\n")[0];
        if (!/^HTTP\/1\.1 101/i.test(status)) {
          this.readyState = 3;
          this.emit("error", new Error(`handshake failed: ${status}`));
          sock.destroy();
          return;
        }

        const expect = createHash("sha1").update(key + GUID).digest("base64");
        const got = /sec-websocket-accept:\s*(.+)/i.exec(head);
        if (!got || got[1].trim() !== expect) {
          this.readyState = 3;
          this.emit("error", new Error("bad Sec-WebSocket-Accept"));
          sock.destroy();
          return;
        }

        handshaken = true;
        this.readyState = 1; // OPEN
        this.emit("open");
      }

      this._drain();
    });
  }

  _drain() {
    for (;;) {
      const b = this._buf;
      if (b.length < 2) return;

      const fin = (b[0] & FIN) !== 0;
      const opcode = b[0] & 0x0f;
      const masked = (b[1] & 0x80) !== 0;
      let len = b[1] & 0x7f;
      let off = 2;

      if (len === 126) {
        if (b.length < off + 2) return;
        len = b.readUInt16BE(off);
        off += 2;
      } else if (len === 127) {
        if (b.length < off + 8) return;
        len = Number(b.readBigUInt64BE(off));
        off += 8;
      }

      let mask = null;
      if (masked) {
        if (b.length < off + 4) return;
        mask = b.subarray(off, off + 4);
        off += 4;
      }

      if (b.length < off + len) return;

      const payload = Buffer.from(b.subarray(off, off + len));
      if (mask) {
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      }
      this._buf = b.subarray(off + len);

      if (opcode === OP_CLOSE) {
        this.close();
        return;
      }
      if (opcode === OP_PING) {
        this._write(OP_PONG, payload);
        continue;
      }
      if (opcode === OP_PONG) continue;

      this._frag = this._frag ? Buffer.concat([this._frag, payload]) : payload;
      if (!fin) continue;

      const msg = this._frag;
      this._frag = null;
      // Browser-compatible shape: listeners read event.data.
      this.emit("message", { data: msg.toString("utf8") });
    }
  }

  _write(opcode, payload) {
    if (this.readyState !== 1) return;
    try {
      this._sock.write(buildFrame(opcode, payload));
    } catch {
      /* socket already gone */
    }
  }

  send(data) {
    if (this.readyState !== 1) throw new Error("socket not open");
    this._write(OP_TEXT, Buffer.from(String(data), "utf8"));
  }

  // Browser-parity listener API. Callers use addEventListener("open"|"message"|
  // "error", fn) with { once: true }, which EventEmitter does not provide.
  addEventListener(type, fn, opts = {}) {
    const wrapped = (ev) => {
      if (opts.once) this.removeEventListener(type, wrapped);
      fn(ev);
    };
    this.on(type, wrapped);
  }

  removeEventListener(type, fn) {
    this.removeListener(type, fn);
  }

  close() {
    if (this._closed) return;
    this._write(OP_CLOSE, Buffer.alloc(0));
    this._closed = true;
    this.readyState = 3;
    try {
      this._sock.destroy();
    } catch {
      /* already closed */
    }
  }
}
