window.nativeChallengeServer = function nativeChallengeServer(day, config) {
  return `
const http = require("node:http");
const net = require("node:net");
const crypto = require("node:crypto");
const { createRawGrpcServer } = require("./perfscale/host-transports.cjs");
const day = ${day};
const contract = ${JSON.stringify(config)};
const products = [{ sku: "SKU-42", name: "Load tester hoodie", price: 42 }];
const faultState = { enabled: false, delayMs: ${JSON.stringify({1:180,2:120,3:350,4:250,5:120,6:150,7:150,8:600}[day] || 200)}, errorRate: ${[1,3,19].includes(day) ? 0.02 : 0}, requests: 0 };
const runtimeStats = { requests: 0, errors: 0, active: 0, latencies: [], recent: [], protocols: {}, startedAt: Date.now(), cpuAt: process.cpuUsage(), cpuTime: Date.now() };
function record(protocol, durationMs, failed = false) {
  runtimeStats.requests += 1;
  if (failed) runtimeStats.errors += 1;
  runtimeStats.latencies.push(durationMs);
  if (runtimeStats.latencies.length > 1000) runtimeStats.latencies.shift();
  const now = Date.now();
  runtimeStats.recent.push(now);
  while (runtimeStats.recent[0] < now - 1000) runtimeStats.recent.shift();
  const item = runtimeStats.protocols[protocol] ||= { requests: 0, errors: 0 };
  item.requests += 1;
  if (failed) item.errors += 1;
}
function snapshot() {
  const now = Date.now();
  const cpu = process.cpuUsage(runtimeStats.cpuAt);
  const cpuPercent = Math.min(100, (cpu.user + cpu.system) / Math.max(1, now - runtimeStats.cpuTime) / 10000);
  runtimeStats.cpuAt = process.cpuUsage();
  runtimeStats.cpuTime = now;
  const sorted = [...runtimeStats.latencies].sort((a, b) => a - b);
  return { requests: runtimeStats.requests, errors: runtimeStats.errors, active: runtimeStats.active, rps: runtimeStats.recent.length, p95: sorted[Math.floor(sorted.length * .95)] || 0, cpuPercent: cpu.user + cpu.system > 0 ? cpuPercent : null, memoryMb: process.memoryUsage().rss > 0 ? process.memoryUsage().rss / 1048576 : null, protocols: runtimeStats.protocols, fault: faultState };
}
function faultDelay() { return faultState.enabled ? faultState.delayMs : 0; }
function faultFailure() { return faultState.enabled && faultState.errorRate > 0 && ++faultState.requests % Math.round(1 / faultState.errorRate) === 0; }
function delayReply(reply) { const delay = faultDelay(); if (delay) setTimeout(reply, delay); else reply(); }

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
  response.end(JSON.stringify(body));
}

const httpServer = http.createServer(async (request, response) => {
  const url = new URL(request.url || "/", "http://localhost:3000");
  const startedAt = performance.now();
  runtimeStats.active += 1;
  response.on("finish", () => { runtimeStats.active -= 1; record("http", performance.now() - startedAt, response.statusCode >= 500); });
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "*");
  response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  if (request.method === "OPTIONS") return response.writeHead(204).end();
  if (url.pathname === "/api/system/stats") return json(response, 200, snapshot());
  if (url.pathname === "/api/fault") {
    if (request.method === "POST") {
      let raw = "";
      for await (const chunk of request) raw += chunk;
      const input = JSON.parse(raw || "{}");
      if (typeof input.enabled === "boolean") faultState.enabled = input.enabled;
      if (Number.isFinite(input.delayMs)) faultState.delayMs = Math.max(0, Math.min(10000, input.delayMs));
      if (Number.isFinite(input.errorRate)) faultState.errorRate = Math.max(0, Math.min(1, input.errorRate));
    }
    return json(response, 200, faultState);
  }
  if (url.pathname === "/api/health") return json(response, 200, { status: "ok", day, protocols: activeProtocols });
  if (faultFailure()) {
    await new Promise((resolve) => setTimeout(resolve, faultDelay()));
    return json(response, 503, { code: "FAULT_INJECTED", message: "Incident injected from System Stats" });
  }
  if (faultDelay()) await new Promise((resolve) => setTimeout(resolve, faultDelay()));
  if (day === 1 && url.pathname === "/api/products") return json(response, 200, products);
  if (day === 1 && url.pathname === "/api/checkout") return json(response, 201, { orderId: "ord_1024", status: "paid", total: 42, payment: { transactionId: "txn_1024" } });
  if (day === 2 && url.pathname === "/api/balance") return json(response, 200, { accountId: url.searchParams.get("accountId") || "acc_1024", balance: 1250.5, currency: "USD" });
  if (day === 3 && url.pathname === "/api/payments") return json(response, 201, { paymentId: "pay_1024", status: "pending" });
  if ([4, 14, 24].includes(day) && url.pathname === "/graphql") return json(response, 200, day === 4 ? { data: { search: [{ id: "SKU-42", name: "Load tester hoodie", stock: 42 }] } } : { data: { product: { id: "SKU-42", stock: 42, promotion: { id: "SALE", discount: 20 } } }, extensions: { inventoryCalls: 1 } });
  if (day === 8 && url.pathname === "/v1/chat/completions") {
    response.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8" });
    response.write('data: {"delta":{"content":"Checkout CPU saturation."}}\\n\\n');
    return response.end('data: {"usage":{"prompt_tokens":24,"completion_tokens":4}}\\n\\ndata: [DONE]\\n\\n');
  }
  if (day === 23 && url.pathname.startsWith("/tracking/orders/")) return json(response, 200, contract.body);
  if (day === 24 && url.pathname === "/api/finale/checkout") return json(response, 201, contract.body);
  if (day > 8 && url.pathname === contract.endpoint.split("?")[0]) return json(response, 200, contract.body);
  return json(response, 404, { code: "NOT_FOUND", message: "Cannot " + url.pathname });
});

const activeProtocols = ["http"];
function wsFrame(text) {
  const body = Buffer.from(text);
  if (body.length >= 126) throw new Error("challenge WebSocket payload too large");
  return Buffer.concat([Buffer.from([0x81, body.length]), body]);
}
function wsMessages(buffer) {
  if (buffer.length < 2) return [];
  const length = buffer[1] & 127;
  const masked = Boolean(buffer[1] & 128);
  const offset = masked ? 6 : 2;
  if (length === 126 || buffer.length < offset + length) return [];
  const mask = masked ? buffer.subarray(2, 6) : null;
  const body = Buffer.from(buffer.subarray(offset, offset + length));
  if (mask) for (let index = 0; index < body.length; index++) body[index] ^= mask[index % 4];
  return [body.toString()];
}
httpServer.on("upgrade", (request, socket) => {
  const accepted = request.headers["sec-websocket-key"];
  if (!accepted) return socket.destroy();
  const path = new URL(request.url, "http://localhost").pathname;
  runtimeStats.active += 1;
  socket.on("close", () => { runtimeStats.active -= 1; });
  socket.write("HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\nSec-WebSocket-Accept: " + crypto.createHash("sha1").update(accepted + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64") + "\\r\\n\\r\\n");
  let buffer = Buffer.alloc(0);
  let sequence = 0;
  socket.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    if (buffer[0] === 0x88) return socket.end(Buffer.from([0x88, 0]));
    if (buffer[0] === 0x89) return socket.write(Buffer.from([0x8a, 0]));
    for (const raw of wsMessages(buffer)) {
      buffer = Buffer.alloc(0);
      let message;
      try { message = JSON.parse(raw); } catch { continue; }
      sequence += 1;
      const startedAt = performance.now();
      const send = (body) => delayReply(() => { socket.write(wsFrame(JSON.stringify(body))); record("websocket", performance.now() - startedAt); });
      if (day === 12 || path === "/rtc/signaling") send({ type: "answer", sessionId: message.sessionId || "rtc_1024", rtt: 42, jitter: 4, packetsLost: 0, framesDecoded: 900 });
      else if (day === 23 || path === "/locations") send({ type: "location", orderId: "ord_1024", sequence: sequence, timestamp: Date.now() });
      else send({ type: "trade", symbol: message.symbol || "SBER", price: 110.25, sequence: sequence, sentAt: Date.now() });
    }
  });
});
httpServer.listen(3000, "0.0.0.0", () => console.log("HTTP/WebSocket challenge server listening on port 3000"));

function startGrpc() {
  activeProtocols.push("grpc");
  createRawGrpcServer((method, request, reply) => {
    const startedAt = performance.now();
    const respond = (body) => delayReply(() => { reply(body); record("grpc", performance.now() - startedAt); });
    if (method === "wallet.v1.Wallet/GetBalance") respond({ accountId: request.accountId || "acc_1024", balance: 1250.5, currency: "USD" });
    else if (method === "wallet.v1.Wallet/WatchBalance") {
      respond({ accountId: request.accountId || "acc_1024", balance: 1250.5, currency: "USD", sequence: 1 });
      respond({ accountId: request.accountId || "acc_1024", balance: 1251, currency: "USD", sequence: 2 });
    } else respond({ deviceId: request.deviceId || "sensor-42", seq: request.seq || 1, value: request.value || 21.5, timestamp: request.timestamp || Date.now(), pending: 12 });
  }).listen(3001, "0.0.0.0", () => console.log("Native gRPC HTTP/2 server listening on port 3001"));
}

function startFix() {
  activeProtocols.push("tcp");
  net.createServer((socket) => {
    socket.on("data", (chunk) => {
      const startedAt = performance.now();
      const source = chunk.toString();
      const id = source.match(/11=([^\\x01|]+)/)?.[1] || "AOL-1";
      delayReply(() => { socket.write("8=FIX.4.4\\x0135=8\\x0111=" + id + "\\x0134=1024\\x0139=2\\x0155=SBER\\x0110=000\\x01"); record("tcp", performance.now() - startedAt); });
    });
  }).listen(3002, "0.0.0.0", () => console.log("Native FIX TCP gateway listening on port 3002"));
}

function startNats() {
  activeProtocols.push("nats");
  const subscribers = new Set();
  net.createServer((socket) => {
    socket.write('INFO {"server_id":"advent-of-load","version":"2.11.0","proto":1,"host":"localhost","port":4222}\\r\\n');
    let buffer = "";
    const subscriptions = [];
    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      while (true) {
        const lineEnd = buffer.indexOf("\\r\\n");
        if (lineEnd < 0) break;
        const line = buffer.slice(0, lineEnd);
        if (line.startsWith("PUB ")) {
          const [, subject, sizeText] = line.split(" ");
          const size = Number(sizeText);
          if (buffer.length < lineEnd + 4 + size) break;
          const body = buffer.slice(lineEnd + 2, lineEnd + 2 + size);
          buffer = buffer.slice(lineEnd + 4 + size);
          const startedAt = performance.now();
          for (const subscription of subscribers) if (subscription.subject === subject) delayReply(() => { subscription.socket.write("MSG " + subject + " " + subscription.sid + " " + size + "\\r\\n" + body + "\\r\\n"); record("nats", performance.now() - startedAt); });
          continue;
        }
        buffer = buffer.slice(lineEnd + 2);
        if (line.startsWith("SUB ")) {
          const [, subject, sid] = line.split(" ");
          const subscription = { socket, subject, sid };
          subscriptions.push(subscription);
          subscribers.add(subscription);
        } else if (line === "PING") socket.write("PONG\\r\\n");
      }
    });
    socket.on("close", () => subscriptions.forEach((subscription) => subscribers.delete(subscription)));
  }).listen(4222, "0.0.0.0", () => console.log("Native NATS broker listening on port 4222"));
}

if ([6, 13].includes(day)) startGrpc();
if ([9, 16].includes(day)) startFix();
if ([7, 18, 23, 24].includes(day)) startNats();
if ([5, 12, 23, 24].includes(day)) activeProtocols.push("websocket");
`;
};
