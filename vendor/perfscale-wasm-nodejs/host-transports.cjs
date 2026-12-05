"use strict";

const net = require("node:net");
let dgram;
if (!process.env.ADVENT_NATIVE_RELAY_URL) {
  try { dgram = require("node:dgram"); } catch {}
}
const fs = require("node:fs");
const protobuf = require("./protobuf.cjs");

const sequences = new Map();
const memorySubjects = new Map();
const grpcConnections = new Map();
const grpcStreams = new Map();
const grpcSchemas = Object.create(null);
const grpcDescriptors = new Map();
const grpcReflectionCache = new Map();
let nextGrpcConnection = 1;
let nextGrpcStream = 1;

function registerGrpcRoot(root) {
  root.resolveAll();
  const visit = (entry) => {
    if (entry.methodsArray) {
      for (const method of entry.methodsArray) {
        const name = `${entry.fullName.slice(1)}/${method.name}`;
        const kind = method.requestStream ? method.responseStream ? "bidi" : "client" : method.responseStream ? "server" : "unary";
        grpcSchemas[name] = { kind, request: { protobufType: method.resolvedRequestType }, response: { protobufType: method.resolvedResponseType } };
        grpcDescriptors.set(entry.fullName.slice(1), root);
      }
    }
    for (const nested of entry.nestedArray || []) visit(nested);
  };
  visit(root);
  return root;
}

function registerGrpcProto(source) {
  registerGrpcRoot(protobuf.parse(source, { keepCase: true }).root);
}

function registerGrpcDescriptor(bytes) {
  const set = protobuf.descriptor.FileDescriptorSet.decode(bytes);
  return registerGrpcRoot(protobuf.Root.fromDescriptor(set));
}

registerGrpcProto(`
syntax = "proto3";
package wallet.v1;
service Wallet {
  rpc GetBalance(BalanceRequest) returns (Balance);
  rpc WatchBalance(BalanceRequest) returns (stream Balance);
}
message BalanceRequest { string accountId = 1; }
message Balance { string accountId = 1; double balance = 2; string currency = 3; int32 sequence = 4; }
`);
registerGrpcProto(`
syntax = "proto3";
package telemetry.v1;
service Telemetry {
  rpc Publish(Sample) returns (Ack);
  rpc Stream(stream Sample) returns (stream Ack);
}
message Sample { string deviceId = 1; int32 seq = 2; double value = 3; int64 timestamp = 4; }
message Ack { string deviceId = 1; int32 seq = 2; double value = 3; int64 timestamp = 4; int32 pending = 5; }
`);
registerGrpcProto(`
syntax = "proto3";
package grpc.reflection.v1;
service ServerReflection { rpc ServerReflectionInfo(stream ServerReflectionRequest) returns (stream ServerReflectionResponse); }
message ServerReflectionRequest { string host = 1; string fileContainingSymbol = 3; }
message FileDescriptorResponse { repeated bytes fileDescriptorProto = 4; }
message ServerReflectionResponse { string validHost = 1; ServerReflectionRequest originalRequest = 2; FileDescriptorResponse fileDescriptorResponse = 4; }
`);

function expand(value, action) {
  if (typeof value !== "string") return value;
  const seq = (sequences.get(action) || 0) + 1;
  sequences.set(action, seq);
  return value.replaceAll("${seq}", String(seq)).replaceAll("${now_ms}", String(Date.now())).replaceAll("${now}", new Date().toISOString());
}

function payload(params) {
  if (params.send_base64 != null) return Buffer.from(params.send_base64, "base64");
  if (params.send != null) return expand(params.send, "raw");
  return null;
}

function address(params) {
  return params.address || `${params.host}:${params.port}`;
}

function result(value, options = {}) {
  return {
    success: options.success !== false,
    value: { duration_ms: options.durationMs || 0, ...value },
    logs: options.log ? [options.log] : [],
    ...(options.sample === false ? {} : { httpSample: { duration_ms: options.durationMs || 0, status: 0, failed: options.success === false } }),
  };
}

async function tcp(params) {
  const started = performance.now();
  const target = address(params);
  const body = payload(params);
  const expect = params.expect;
  const shouldRead = params.read ?? expect != null;
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: params.host || target.split(":")[0], port: Number(params.port || target.split(":").at(-1)) });
    const chunks = [];
    let settled = false;
    const finish = (success, error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const response = chunks.join("");
      socket.destroy();
      const matched = expect == null || response.includes(expect);
      const ok = success && matched;
      const durationMs = performance.now() - started;
      resolve(result({ connected: success, sent: body?.length || 0, received: response.length, response, ...(error ? { error } : {}) }, {
        success: ok,
        durationMs,
        log: `TCP ${target} → ${ok ? `connected, sent ${body?.length || 0}B, recv ${response.length}B` : `ERROR: ${error || "response did not match"}`} (${durationMs.toFixed(2)}ms)`,
      }));
    };
    const timer = setTimeout(() => finish(false, `TIMEOUT after ${params.timeout || 10000}ms`), Number(params.timeout || 10000));
    socket.once("connect", () => {
      if (body) socket.write(body);
      if (!shouldRead) finish(true);
    });
    socket.on("data", (chunk) => { chunks.push(chunk.toString()); finish(true); });
    socket.once("error", (error) => finish(false, error.message));
    if (shouldRead) socket.once("end", () => finish(chunks.length > 0));
  });
}

async function udp(params) {
  const started = performance.now();
  const target = address(params);
  const body = payload(params);
  if (!body) return result({ connected: false, error: "'send' (or 'send_base64') is required for UDP" }, { success: false });
  const expect = params.expect;
  const shouldRead = params.read ?? expect != null;
  if (!dgram) {
    const relay = process.env.ADVENT_NATIVE_RELAY_URL;
    if (!relay) return result({ error: "UDP sockets are unavailable; set ADVENT_NATIVE_RELAY_URL to a Node.js relay" }, { success: false, durationMs: performance.now() - started });
    try {
      const response = await fetch(`${relay.replace(/\/$/, "")}/api/relay/udp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: target, send_base64: body.toString("base64"), read: shouldRead, timeout: Number(params.timeout || 10000) }),
        signal: AbortSignal.timeout(Number(params.timeout || 10000) + 1000),
      });
      const reply = await response.json();
      const received = reply.response_base64 ? Buffer.from(reply.response_base64, "base64") : Buffer.alloc(0);
      const text = received.toString();
      const success = response.ok && !reply.error && (expect == null || text.includes(expect));
      const relayError = reply.error || (!response.ok ? `Relay HTTP ${response.status}` : null);
      if (!success) console.error(`[udp-relay] ${relayError || "response did not match"}`);
      return result({ sent: body.length, received: received.length, response: text, relayed: true, ...(relayError ? { error: relayError } : {}) }, {
        success,
        durationMs: performance.now() - started,
        log: `UDP ${target} via Node relay → ${reply.error || `sent ${body.length}B, recv ${received.length}B`}`,
      });
    } catch (error) {
      console.error(`[udp-relay] ${error.message}`);
      return result({ error: `UDP relay failed: ${error.message}` }, { success: false, durationMs: performance.now() - started });
    }
  }
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    let settled = false;
    const finish = (response, error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const text = response?.toString() || "";
      socket.close();
      const success = !error && (expect == null || text.includes(expect));
      const durationMs = performance.now() - started;
      resolve(result({ sent: body.length, received: response?.length || 0, response: text, ...(error ? { error } : {}) }, {
        success,
        durationMs,
        log: `UDP ${target} → ${error || `sent ${body.length}B, recv ${response?.length || 0}B`} (${durationMs.toFixed(2)}ms)`,
      }));
    };
    const timer = setTimeout(() => finish(null, shouldRead ? `TIMEOUT after ${params.timeout || 10000}ms` : undefined), Number(params.timeout || 10000));
    socket.once("error", (error) => finish(null, error.message));
    socket.once("message", (message) => finish(message));
    socket.send(body, Number(params.port || target.split(":").at(-1)), params.host || target.split(":")[0], (error) => {
      if (error) finish(null, error.message);
      else if (!shouldRead) finish(Buffer.alloc(0));
    });
  });
}

function memorySubscribe(subject, matcher, count, timeoutMs) {
  return new Promise((resolve, reject) => {
    const messages = [];
    const timer = setTimeout(() => {
      memorySubjects.set(subject, (memorySubjects.get(subject) || []).filter((item) => item !== listener));
      reject(new Error(`subscribe timeout: received ${messages.length}/${count}`));
    }, timeoutMs);
    const listener = (message) => {
      if (matcher && !message.includes(matcher)) return;
      messages.push(message);
      if (messages.length >= count) {
        clearTimeout(timer);
        memorySubjects.set(subject, (memorySubjects.get(subject) || []).filter((item) => item !== listener));
        resolve(messages);
      }
    };
    memorySubjects.set(subject, [...(memorySubjects.get(subject) || []), listener]);
  });
}

async function memoryPubsub(params, started) {
  const subject = params.subject;
  const subscribe = params.subscribe;
  const publishes = params.publish == null ? [] : Array.isArray(params.publish) ? params.publish : [params.publish];
  const waiting = subscribe ? memorySubscribe(subject, subscribe.until_contains, Number(subscribe.count || 1), Number(subscribe.timeout_ms || 5000)) : null;
  for (const item of publishes) {
    const message = typeof item === "string" ? expand(item, `pubsub:${subject}`) : JSON.stringify(item);
    for (const listener of memorySubjects.get(subject) || []) listener(message);
  }
  const messages = waiting ? await waiting : [];
  return result({ published: publishes.length, received: messages.length, body: messages.join("\n"), metrics: {
    pubsub_msgs_published: publishes.length,
    pubsub_msgs_received: messages.length,
    pubsub_e2e_ms: messages.map(() => performance.now() - started),
    pubsub_publish_ms: publishes.map(() => 0),
  } }, { sample: false, durationMs: performance.now() - started });
}

function natsParseMessages(text, subject) {
  const messages = [];
  const expression = new RegExp(`MSG\\s+${subject.replaceAll(".", "\\.")}\\s+\\S+\\s+(\\d+)\\r\\n`, "g");
  let match;
  while ((match = expression.exec(text))) {
    const start = match.index + match[0].length;
    const length = Number(match[1]);
    if (start + length > text.length) break;
    messages.push(text.slice(start, start + length));
  }
  return messages;
}

async function natsPubsub(params, started) {
  const url = new URL(params.url || "nats://localhost:4222");
  const subject = params.subject;
  const subscribe = params.subscribe;
  const publishes = params.publish == null ? [] : Array.isArray(params.publish) ? params.publish : [params.publish];
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: url.hostname, port: Number(url.port || 4222) });
    let received = "";
    let matched = [];
    let sent = false;
    const timer = setTimeout(() => finish(new Error(`NATS subscribe timeout: received ${matched.length}/${subscribe?.count || 0}`)), Number(subscribe?.timeout_ms || params.timeout || 5000));
    const finish = (error) => {
      clearTimeout(timer);
      socket.destroy();
      if (error) reject(error);
      else resolve(result({ published: publishes.length, received: matched.length, body: matched.join("\n"), metrics: {
        pubsub_msgs_published: publishes.length,
        pubsub_msgs_received: matched.length,
        pubsub_e2e_ms: matched.map(() => performance.now() - started),
        pubsub_publish_ms: publishes.map(() => 0),
        pubsub_connect_ms: [performance.now() - started],
      } }, { sample: false, durationMs: performance.now() - started }));
    };
    socket.on("data", (chunk) => {
      received += chunk.toString();
      if (!sent && received.includes("INFO")) {
        sent = true;
        setTimeout(() => {
          if (subscribe) socket.write(`SUB ${subject} perfscale-1\r\n`);
          for (const item of publishes) {
            const body = typeof item === "string" ? expand(item, `pubsub:${subject}`) : JSON.stringify(item);
            socket.write(`PUB ${subject} ${Buffer.byteLength(body)}\r\n${body}\r\n`);
          }
          socket.end("PING\r\n");
          if (!subscribe) setImmediate(() => finish());
        }, 0);
      }
      if (subscribe) {
        const messages = natsParseMessages(received, subject);
        for (const message of messages) {
          if (!matched.includes(message) && (!subscribe.until_contains || message.includes(subscribe.until_contains))) matched.push(message);
        }
        if (matched.length >= Number(subscribe.count || 1)) finish();
      }
    });
    socket.once("error", finish);
  });
}

function encodeVarint(value) {
  let current = BigInt(value || 0);
  const bytes = [];
  while (current > 127n) {
    bytes.push(Number((current & 127n) | 128n));
    current >>= 7n;
  }
  bytes.push(Number(current));
  return Buffer.from(bytes);
}

function decodeVarint(buffer, state) {
  let value = 0n;
  let shift = 0n;
  while (state.offset < buffer.length) {
    const byte = buffer[state.offset++];
    value |= BigInt(byte & 127) << shift;
    if (!(byte & 128)) return value;
    shift += 7n;
  }
  throw new Error("invalid protobuf varint");
}

function encodeProto(value, schema) {
  if (schema?.protobufType) return schema.protobufType.encode(schema.protobufType.fromObject(value || {})).finish();
  const chunks = [];
  for (const [name, [field, type]] of Object.entries(schema || {})) {
    if (value?.[name] == null) continue;
    if (type === "string") {
      const body = Buffer.from(String(value[name]));
      chunks.push(encodeVarint((field << 3) | 2), encodeVarint(body.length), body);
    } else if (type === "double") {
      const body = Buffer.alloc(8);
      body.writeDoubleLE(Number(value[name]));
      chunks.push(encodeVarint((field << 3) | 1), body);
    } else chunks.push(encodeVarint(field << 3), encodeVarint(value[name]));
  }
  return Buffer.concat(chunks);
}

function decodeProto(buffer, schema) {
  if (schema?.protobufType) return schema.protobufType.toObject(schema.protobufType.decode(buffer), { longs: Number, enums: String, bytes: String, defaults: false });
  const value = {};
  const fields = new Map(Object.entries(schema || {}).map(([name, [field, type]]) => [field, [name, type]]));
  const state = { offset: 0 };
  while (state.offset < buffer.length) {
    const key = Number(decodeVarint(buffer, state));
    const definition = fields.get(key >> 3);
    const wire = key & 7;
    let decoded;
    if (wire === 0) decoded = Number(decodeVarint(buffer, state));
    else if (wire === 1) { decoded = buffer.readDoubleLE(state.offset); state.offset += 8; }
    else if (wire === 2) {
      const length = Number(decodeVarint(buffer, state));
      const body = buffer.subarray(state.offset, state.offset + length);
      state.offset += length;
      decoded = body.toString();
    } else if (wire === 5) { decoded = buffer.readUInt32LE(state.offset); state.offset += 4; }
    else throw new Error(`unsupported protobuf wire type ${wire}`);
    if (definition) value[definition[0]] = decoded;
  }
  return value;
}

function grpcFrame(value, schema) {
  const body = Buffer.isBuffer(value) ? value : encodeProto(value, schema);
  const header = Buffer.alloc(5);
  header.writeUInt32BE(body.length, 1);
  return Buffer.concat([header, body]);
}

function grpcDecodeFrames(buffer, schema) {
  const messages = [];
  let offset = 0;
  while (offset + 5 <= buffer.length) {
    const length = buffer.readUInt32BE(offset + 1);
    if (offset + 5 + length > buffer.length) break;
    messages.push(decodeProto(buffer.subarray(offset + 5, offset + 5 + length), schema));
    offset += 5 + length;
  }
  return messages;
}

function grpcTarget(params) {
  return String(params.url || "grpc://localhost:3000").replace(/^grpc:/, "http:").replace(/^grpcs:/, "https:");
}

function h2Frame(type, flags, streamId, payload = Buffer.alloc(0)) {
  const header = Buffer.alloc(9);
  header.writeUIntBE(payload.length, 0, 3);
  header[3] = type;
  header[4] = flags;
  header.writeUInt32BE(streamId, 5);
  return payload.length ? Buffer.concat([header, payload]) : header;
}

function h2Headers(entries) {
  const chunks = [];
  for (const [name, value] of entries) {
    const nameBytes = Buffer.from(name);
    const valueBytes = Buffer.from(String(value));
    if (nameBytes.length > 127 || valueBytes.length > 127) throw new Error("HPACK header too long");
    chunks.push(Buffer.from([0, nameBytes.length]), nameBytes, Buffer.from([valueBytes.length]), valueBytes);
  }
  return Buffer.concat(chunks);
}

function h2DecodeHeaders(buffer) {
  const headers = {};
  let offset = 0;
  while (offset < buffer.length) {
    const prefix = buffer[offset++];
    if (prefix !== 0) throw new Error("unsupported HPACK representation");
    const nameLength = buffer[offset++];
    const name = buffer.subarray(offset, offset + nameLength).toString();
    offset += nameLength;
    const valueLength = buffer[offset++];
    headers[name] = buffer.subarray(offset, offset + valueLength).toString();
    offset += valueLength;
  }
  return headers;
}

class RawHttp2Connection {
  constructor(params) {
    const url = new URL(grpcTarget(params));
    this.socket = net.createConnection({ host: url.hostname, port: Number(url.port || 80) });
    this.buffer = Buffer.alloc(0);
    this.streams = new Map();
    this.nextStream = 1;
    this.connected = false;
    this.pending = [];
    this.socket.on("connect", () => {
      this.socket.write("PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n");
      this.socket.write(h2Frame(4, 0, 0));
      this.connected = true;
      for (const frame of this.pending) this.socket.write(frame);
      this.pending = [];
    });
    this.socket.on("data", (chunk) => this.consume(Buffer.from(Array.from(chunk))));
    this.socket.on("error", (error) => {
      for (const stream of this.streams.values()) { stream.error = error.message; stream.ended = true; }
    });
  }
  write(frame) {
    if (this.connected) this.socket.write(frame);
    else this.pending.push(frame);
  }
  consume(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 9) {
      const length = this.buffer.readUIntBE(0, 3);
      if (this.buffer.length < length + 9) break;
      const type = this.buffer[3];
      const flags = this.buffer[4];
      const streamId = this.buffer.readUInt32BE(5) & 0x7fffffff;
      const payload = this.buffer.subarray(9, 9 + length);
      this.buffer = this.buffer.subarray(9 + length);
      if (type === 4 && !(flags & 1)) this.write(h2Frame(4, 1, 0));
      const state = this.streams.get(streamId);
      if (!state) continue;
      if (type === 0) {
        state.buffer = Buffer.concat([state.buffer, payload]);
        const messages = grpcDecodeFrames(state.buffer, state.schema.response);
        if (messages.length) { state.messages.push(...messages); state.buffer = Buffer.alloc(0); }
      }
      if (type === 1) {
        const headers = h2DecodeHeaders(payload);
        if (headers["grpc-status"] != null) state.status = Number(headers["grpc-status"]);
      }
      if (flags & 1) state.ended = true;
    }
  }
  request(params) {
    const schema = params.schema || grpcSchemas[params.method];
    if (!schema) throw new Error(`no host protobuf schema for ${params.method}`);
    const id = this.nextStream;
    this.nextStream += 2;
    const state = { id, method: params.method, schema, buffer: Buffer.alloc(0), messages: [], status: 0, ended: false };
    this.streams.set(id, state);
    const headers = [[":method", "POST"], [":scheme", "http"], [":path", `/${params.method}`], ["content-type", "application/grpc"], ["te", "trailers"], ...Object.entries(params.metadata || {})];
    state.stream = {
      write: (body) => this.write(h2Frame(0, 0, id, body)),
      end: (body) => this.write(h2Frame(0, 1, id, body || Buffer.alloc(0))),
      close: () => { state.ended = true; this.write(h2Frame(7, 0, 0)); },
    };
    this.write(h2Frame(1, 4, id, h2Headers(headers)));
    return state;
  }
  close() { this.socket.destroy(); }
}

function createRawGrpcServer(handler) {
  return net.createServer((socket) => {
    let buffer = Buffer.alloc(0);
    let preface = true;
    const streams = new Map();
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, Buffer.from(Array.from(chunk))]);
      if (preface) {
        if (buffer.length < 24) return;
        buffer = buffer.subarray(24);
        preface = false;
        socket.write(h2Frame(4, 0, 0));
      }
      while (buffer.length >= 9) {
        const length = buffer.readUIntBE(0, 3);
        if (buffer.length < length + 9) break;
        const type = buffer[3];
        const flags = buffer[4];
        const streamId = buffer.readUInt32BE(5) & 0x7fffffff;
        const payload = buffer.subarray(9, 9 + length);
        buffer = buffer.subarray(9 + length);
        if (type === 4) { if (!(flags & 1)) socket.write(h2Frame(4, 1, 0)); continue; }
        if (type === 1) {
          const headers = h2DecodeHeaders(payload);
          const method = headers[":path"].slice(1);
          const schema = grpcSchemas[method];
          streams.set(streamId, { method, schema, buffer: Buffer.alloc(0), responded: false });
        }
        const state = streams.get(streamId);
        if (!state) continue;
        if (type === 0) {
          if (payload.length) state.buffer = Buffer.concat([state.buffer, payload]);
          if (!state.responded) {
            state.responded = true;
            socket.write(h2Frame(1, 4, streamId, h2Headers([[":status", "200"], ["content-type", "application/grpc"], ["trailer", "grpc-status"]])));
          }
          while (state.schema && state.buffer.length >= 5 && state.buffer.length >= state.buffer.readUInt32BE(1) + 5) {
            const size = state.buffer.readUInt32BE(1);
            const request = decodeProto(state.buffer.subarray(5, 5 + size), state.schema.request);
            state.buffer = state.buffer.subarray(5 + size);
            if (state.method === "grpc.reflection.v1.ServerReflection/ServerReflectionInfo") {
              const root = grpcDescriptors.get(request.fileContainingSymbol);
              const files = root ? root.toDescriptor("proto3").file.map((file) => protobuf.descriptor.FileDescriptorProto.encode(file).finish()) : [];
              socket.write(h2Frame(0, 0, streamId, grpcFrame({ originalRequest: request, fileDescriptorResponse: { fileDescriptorProto: files } }, state.schema.response)));
              continue;
            }
            handler(state.method, request, (message) => socket.write(h2Frame(0, 0, streamId, grpcFrame(message, state.schema.response))));
          }
        }
        if (flags & 1) socket.write(h2Frame(1, 5, streamId, h2Headers([["grpc-status", state.schema ? "0" : "12"]])));
      }
    });
  });
}

async function fetchGrpcReflection(client, params, service) {
  const state = client.request({ method: "grpc.reflection.v1.ServerReflection/ServerReflectionInfo", metadata: params.metadata });
  state.stream.end(grpcFrame({ host: "", fileContainingSymbol: service }, state.schema.request));
  const deadline = Date.now() + Number(params.timeout_ms || params.timeout || 10000);
  while (!state.ended && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 2));
  if (!state.ended || state.error || state.status !== 0) throw new Error(state.error || `gRPC reflection failed with status ${state.status || 14}`);
  const files = state.messages.flatMap((message) => message.fileDescriptorResponse?.fileDescriptorProto || []).map((file) => Buffer.from(file, "base64"));
  if (!files.length) throw new Error(`gRPC reflection returned no descriptor for ${service}`);
  return protobuf.descriptor.FileDescriptorSet.encode({ file: files }).finish();
}

async function loadGrpcReflection(client, params) {
  const service = params.reflection_service || params.method?.split("/")[0];
  if (!service) return;
  const key = `${grpcTarget(params)}:${service}`;
  if (!grpcReflectionCache.has(key)) {
    const pending = fetchGrpcReflection(client, params, service);
    grpcReflectionCache.set(key, pending);
    pending.catch(() => grpcReflectionCache.delete(key));
  }
  registerGrpcDescriptor(await grpcReflectionCache.get(key));
}

async function configureGrpc(client, params) {
  if (params.descriptor_set) {
    const value = String(params.descriptor_set);
    const bytes = value.startsWith("base64,") ? Buffer.from(value.slice(7), "base64") : fs.readFileSync(value);
    if (bytes.length > 10_000_000) throw new Error("gRPC descriptor set exceeds 10 MB");
    registerGrpcDescriptor(bytes);
  }
  if (params.proto) {
    const value = String(params.proto);
    registerGrpcProto(value.includes("syntax") ? value : fs.readFileSync(value, "utf8"));
  }
  if (params.reflection) await loadGrpcReflection(client, params);
}

async function openGrpc(params) {
  const id = `grpc-${nextGrpcConnection++}`;
  const client = new RawHttp2Connection(params);
  try { await configureGrpc(client, params); }
  catch (error) { client.close(); throw error; }
  grpcConnections.set(id, client);
  return { id, client };
}

function grpcRequest(connection, params) {
  return connection.client.request(params);
}

async function grpcUnary(connection, params, started) {
  const state = grpcRequest(connection, params);
  state.stream.end(grpcFrame(params.payload || {}, state.schema.request));
  const deadline = Date.now() + Number(params.timeout || 10000);
  while (!state.ended && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 2));
  if (!state.ended) state.stream.close();
  const status = state.error ? 14 : state.status;
  const body = state.messages.at(-1);
  const success = status === Number(params.expect_status || 0) && !state.error;
  return result({ status, ...(body ? { body } : {}), ...(state.error ? { error: state.error } : {}), metrics: {
    grpc_req_duration: [performance.now() - started], grpc_msg_rtt: [performance.now() - started], grpc_msgs_sent: 1, grpc_msgs_received: state.messages.length, grpc_req_failed: success ? 0 : 1,
  } }, { success, sample: false, durationMs: performance.now() - started, log: `gRPC ${params.method} → status ${status}` });
}

async function waitGrpcMessages(state, params) {
  const count = Number(params.count || 1);
  const deadline = Date.now() + Number(params.timeout || 10000);
  let matched = false;
  while (Date.now() < deadline) {
    matched = state.messages.length >= count && (!params.until_contains || state.messages.some((message) => JSON.stringify(message).includes(params.until_contains))) && (!params.until_json || state.messages.some((message) => Object.entries(params.until_json).every(([key, value]) => message[key] === value)));
    if (matched || state.ended) break;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  return { matched, messages: state.messages.splice(0) };
}

async function grpc(params, action, started) {
  if (action === "std/grpc-connect@v1") {
    const connection = await openGrpc(params);
    return result({ id: connection.id, connected: true }, { sample: false, durationMs: performance.now() - started });
  }
  if (action === "std/grpc@v1") {
    const connection = await openGrpc(params);
    try { return await grpcUnary(connection, params, started); } finally { connection.client.close(); grpcConnections.delete(connection.id); }
  }
  if (action === "std/grpc-call@v1") {
    const client = grpcConnections.get(params.id);
    if (!client) throw new Error(`unknown connection id ${params.id}`);
    return grpcUnary({ client }, params, started);
  }
  if (action === "std/grpc-stream-open@v1") {
    const client = grpcConnections.get(params.id);
    if (!client) throw new Error(`unknown connection id ${params.id}`);
    const id = `grpcs-${nextGrpcStream++}`;
    const state = grpcRequest({ client }, params);
    grpcStreams.set(id, state);
    if (state.schema.kind === "server") state.stream.end(grpcFrame(params.payload || {}, state.schema.request));
    return result({ id, kind: state.schema.kind, open: true }, { sample: false, durationMs: performance.now() - started });
  }
  const state = grpcStreams.get(params.id);
  if (!state) throw new Error(`unknown stream id ${params.id}`);
  if (action === "std/grpc-stream-send@v1") {
    const repeat = Number(params.repeat || 1);
    for (let index = 0; index < repeat; index++) {
      state.stream.write(grpcFrame(params.payload || {}, state.schema.request));
      if (params.interval_ms) await new Promise((resolve) => setTimeout(resolve, Number(params.interval_ms)));
    }
    return result({ sent: repeat, metrics: { grpc_msgs_sent: repeat } }, { sample: false, durationMs: performance.now() - started });
  }
  if (action === "std/grpc-stream-recv@v1") {
    const received = await waitGrpcMessages(state, params);
    return result({ messages: received.messages, body: received.messages.map(JSON.stringify).join("\n"), count: received.messages.length, matched: received.matched, metrics: { grpc_msgs_received: received.messages.length } }, { success: received.matched, sample: false, durationMs: performance.now() - started });
  }
  if (action === "std/grpc-stream-close@v1") {
    state.stream.end();
    const deadline = Date.now() + Number(params.timeout || 100);
    while (!state.ended && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 2));
    grpcStreams.delete(params.id);
    const success = state.status === Number(params.expect_status || 0) && !state.error;
    return result({ closed: true, status: state.status, received: state.messages.length, messages: state.messages, metrics: { grpc_msgs_received: state.messages.length, grpc_req_failed: success ? 0 : 1 } }, { success, sample: false, durationMs: performance.now() - started });
  }
  throw new Error(`unsupported gRPC host action ${action}`);
}

async function performAction(action, input) {
  const params = typeof input === "string" ? JSON.parse(input) : input;
  const started = performance.now();
  try {
    if (action === "std/tcp@v1") return await tcp(params);
    if (action === "std/udp@v1") return await udp(params);
    if (action === "std/pubsub@v1") return await (params.driver && params.driver !== "memory" ? natsPubsub(params, started) : memoryPubsub(params, started));
    if (action.startsWith("std/grpc")) return await grpc(params, action, started);
    throw new Error(`unsupported host action ${action}`);
  } catch (error) {
    return result({ connected: false, error: error.message }, { success: false, sample: !action.startsWith("std/grpc") && action !== "std/pubsub@v1", durationMs: performance.now() - started, log: `${action} → ERROR: ${error.stack || error.message}` });
  }
}

function encodeArrowReport(input) {
  return require("./arrow.cjs").encodeArrowReport(input);
}

module.exports = { performAction, grpcSchemas, encodeProto, decodeProto, grpcFrame, grpcDecodeFrames, createRawGrpcServer };
