import { createServer } from "node:http";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createSocket } from "node:dgram";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.env.PORT || 4173);
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const production = process.env.NODE_ENV === "production";
const sessionSecret = process.env.SESSION_SECRET || "advent-of-load-local-development-only";
const repository = process.env.GITHUB_REPOSITORY || "Perfscale/advent-of-load-2026-2027";
const encryptionKey = createHash("sha256").update(sessionSecret).digest();

type OAuthProvider = {
  clientId: string;
  clientSecret: string;
  authorizeUrl: string;
  tokenUrl: string;
  userUrl: string;
  scope: string;
};

function providerConfig(provider: string): OAuthProvider | null {
  const prefix = provider.toUpperCase();
  const clientId = process.env[`${prefix}_CLIENT_ID`];
  const clientSecret = process.env[`${prefix}_CLIENT_SECRET`];
  if (!clientId || !clientSecret || provider !== "github") return null;
  const defaults = { authorizeUrl: "https://github.com/login/oauth/authorize", tokenUrl: "https://github.com/login/oauth/access_token", userUrl: "https://api.github.com/user", scope: "read:user public_repo" };
  const config = { ...defaults, clientId, clientSecret };
  if (!config.authorizeUrl || !config.tokenUrl || !config.userUrl) return null;
  return config as OAuthProvider;
}

function providers() {
  return { github: Boolean(providerConfig("github")) };
}

function signPayload(payload: object) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", sessionSecret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

function verifyPayload(token = "") {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = createHmac("sha256", sessionSecret).update(encoded).digest("base64url");
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return !payload.expires || payload.expires > Date.now() ? payload : null;
  } catch { return null; }
}

function sealSession(payload: object) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
}

function openSession(token = "") {
  try {
    const [iv, tag, encrypted] = token.split(".");
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const payload = JSON.parse(Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("utf8"));
    return payload.expires > Date.now() ? payload : null;
  } catch { return null; }
}

function cookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => part.trim().split("=")).filter(([key, value]) => key && value).map(([key, ...value]) => [key, decodeURIComponent(value.join("="))]));
}

function requestSession(request: any) {
  return openSession(cookies(request.headers.cookie).aol_session);
}

function sessionCookie(id: string) {
  return `aol_session=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${production ? "; Secure" : ""}`;
}

function json(response: any, status: number, body: unknown, headers: Record<string, string> = {}) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  response.end(JSON.stringify(body));
}

class ApiError extends Error {
  status: number;
  code: string;
  retryAfter?: number;

  constructor(status: number, code: string, message = code, retryAfter?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

function sameOrigin(request: any, url: URL) {
  const origin = request.headers.origin;
  const fetchSite = request.headers["sec-fetch-site"];
  return (!origin || origin === url.origin) && (!fetchSite || ["same-origin", "same-site", "none"].includes(fetchSite));
}

function safeReturnTo(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

async function github(path: string, token?: string, options: Record<string, any> = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "advent-of-load",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const detail = await response.text();
    if (response.status === 401) throw new ApiError(401, "github_authentication_expired", "GitHub token expired");
    if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
      const retryAfter = Math.max(1, Number(response.headers.get("x-ratelimit-reset")) * 1000 - Date.now());
      throw new ApiError(429, "github_rate_limited", `GitHub returned 403: ${detail.slice(0, 300)}`, Math.ceil(retryAfter / 1000));
    }
    throw new ApiError(502, "github_api_error", `GitHub returned ${response.status}: ${detail.slice(0, 300)}`);
  }
  return response.status === 204 ? null : response.json();
}

async function submissionIssues(token?: string) {
  const issues = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await github(`/repos/${repository}/issues?state=all&labels=submission&per_page=100&page=${page}`, token);
    issues.push(...batch.filter((issue: any) => !issue.pull_request));
    if (batch.length < 100) break;
  }
  return issues;
}

function issueDay(issue: any) {
  const label = issue.labels.find((item: any) => /^day-(?:[1-9]|1\d|2[0-4])$/.test(item.name));
  return label ? Number(label.name.slice(4)) : null;
}

function publicSubmission(issue: any) {
  return { number: issue.number, url: issue.html_url, day: issueDay(issue), author: issue.user?.login, createdAt: issue.created_at };
}

async function handleSubmissions(request: any, response: any) {
  const session = requestSession(request);
  if (!session?.githubToken || !session?.login) {
    json(response, 401, { error: "github_authentication_required" });
    return;
  }
  if (request.method === "GET") {
    const issues = await submissionIssues(session.githubToken);
    const mine = issues.filter((issue) => issue.user?.login === session.login && issueDay(issue));
    json(response, 200, { days: [...new Set(mine.map(issueDay))].sort((a, b) => Number(a) - Number(b)), submissions: mine.map(publicSubmission) });
    return;
  }
  if (request.method !== "POST") {
    json(response, 405, { error: "method_not_allowed" });
    return;
  }
  if (!request.headers["content-type"]?.startsWith("application/json")) {
    json(response, 415, { error: "json_content_type_required" });
    return;
  }
  let input;
  try {
    let size = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 256_000) throw new ApiError(413, "payload_too_large");
      chunks.push(chunk);
    }
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    json(response, 400, { error: "invalid_json" });
    return;
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    json(response, 400, { error: "invalid_submission" });
    return;
  }
  const day = Number(input.day);
  const report = String(input.report || "").trim();
  const notes = String(input.notes || "").trim();
  const configuration = String(input.configuration || "").trim();
  const submissionId = String(input.submissionId || "").trim();
  const agent = input.agent && typeof input.agent === "object" ? {
    name: String(input.agent.agentName || "WebMCP agent").slice(0, 100),
    model: String(input.agent.model || "unspecified").slice(0, 100),
    effort: ["low", "medium", "high"].includes(input.agent.effort) ? input.agent.effort : "unspecified",
    tokens: Math.max(0, Math.min(1_000_000_000, Number(input.agent.agentTokens) || 0)),
  } : null;
  let reportUrl: URL;
  try { reportUrl = new URL(report); } catch { reportUrl = new URL("invalid:"); }
  if (!Number.isInteger(day) || day < 1 || day > 24 || !["http:", "https:"].includes(reportUrl.protocol) || report.length > 2048 || !notes || notes.length > 20_000 || configuration.length > 150_000 || !/^[A-Za-z0-9_-]{16,100}$/.test(submissionId)) {
    json(response, 400, { error: "invalid_submission" });
    return;
  }
  const acceptance = input.acceptance;
  if (acceptance?.day !== day || acceptance.pass !== true || typeof acceptance.runId !== "string" || acceptance.runId.length > 200 || !Number.isFinite(acceptance.p95) || !Array.isArray(acceptance.checks) || !acceptance.checks.length || acceptance.checks.length > 100 || acceptance.checks.some((check: any) => check.pass !== true)) {
    json(response, 400, { error: "acceptance_gate_required" });
    return;
  }
  const marker = `aol-submission:${createHash("sha256").update(`${session.login}:${day}:${submissionId}`).digest("hex")}`;
  const existingIssues = await submissionIssues(session.githubToken);
  const mine = existingIssues.filter((issue) => issue.user?.login === session.login);
  const duplicate = mine.find((issue) => issue.body?.includes(marker));
  if (duplicate) {
    json(response, 200, { submission: publicSubmission(duplicate), duplicate: true });
    return;
  }
  const recent = mine.filter((issue) => Date.now() - Date.parse(issue.created_at) < 3_600_000);
  if (recent.length >= 10) {
    const oldest = Math.min(...recent.map((issue) => Date.parse(issue.created_at)));
    throw new ApiError(429, "submission_rate_limited", "Hourly submission limit reached", Math.max(1, Math.ceil((oldest + 3_600_000 - Date.now()) / 1000)));
  }
  const agentEvidence = agent ? ["", "### Agent execution", `**Agent:** ${agent.name}`, `**Model:** ${agent.model}`, `**Effort:** ${agent.effort} · ${agent.tokens.toLocaleString("en-US")} tokens`, ""] : [];
  const acceptanceEvidence = ["### Acceptance gate", `**Run ID:** ${String(acceptance.runId)}`, `**p95:** ${Number(acceptance.p95).toFixed(1)} ms`, ...acceptance.checks.map((check: any) => `- ✅ ${String(check.label).slice(0, 300)}`), ""];
  const body = [`<!-- ${marker} -->`, `## Day ${String(day).padStart(2, "0")} submission`, "", `**Report:** ${report}`, ...agentEvidence, "", ...acceptanceEvidence, "### Root cause and evidence", notes, "", "### PerfScale configuration", "```yaml", configuration || "# empty", "```", "", "Published from the Advent of Load workspace."].join("\n");
  const issue = await github(`/repos/${repository}/issues`, session.githubToken, {
    method: "POST",
    body: JSON.stringify({ title: `[Day ${String(day).padStart(2, "0")}] Submission`, body, labels: ["submission", `day-${day}`] }),
  });
  json(response, 201, { submission: publicSubmission(issue) });
}

async function handleLeaderboard(request: any, response: any) {
  const session = requestSession(request);
  const issues = await submissionIssues(session?.githubToken);
  const participants = new Map();
  for (const issue of issues) {
    const login = issue.user?.login;
    const day = issueDay(issue);
    if (!login || !day) continue;
    const participant = participants.get(login) || { handle: login, days: new Set(), latest: null };
    participant.days.add(day);
    if (!participant.latest || issue.created_at > participant.latest.createdAt) participant.latest = publicSubmission(issue);
    participants.set(login, participant);
  }
  const standings = [...participants.values()].map((participant) => {
    const days = [...participant.days].sort((a, b) => a - b);
    let streak = 0;
    let current = 0;
    for (const day of days) {
      current = day > 1 && participant.days.has(day - 1) ? current + 1 : 1;
      streak = Math.max(streak, current);
    }
    return { handle: participant.handle, completed: days.length, streak, score: days.length * 100 + streak * 25, latest: participant.latest };
  }).sort((a, b) => b.completed - a.completed || b.streak - a.streak || a.handle.localeCompare(b.handle));
  json(response, 200, { participants: standings, repository: `https://github.com/${repository}` });
}

const udpRelayWindows = new Map<string, { started: number; count: number }>();

function allowUdpRelay(request: any) {
  const key = String(request.headers["x-forwarded-for"] || request.socket.remoteAddress || "local").split(",")[0];
  const now = Date.now();
  const current = udpRelayWindows.get(key);
  if (!current || now - current.started >= 60_000) {
    udpRelayWindows.set(key, { started: now, count: 1 });
    return true;
  }
  current.count += 1;
  return current.count <= 120;
}

async function handleUdpRelay(request: any, response: any) {
  if (request.method === "OPTIONS") {
    response.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST" });
    response.end();
    return;
  }
  if (request.method !== "POST") {
    json(response, 405, { error: "method_not_allowed" });
    return;
  }
  response.setHeader("Access-Control-Allow-Origin", "*");
  if (!allowUdpRelay(request)) {
    json(response, 429, { error: "udp_relay_rate_limited" }, { "Retry-After": "60" });
    return;
  }
  let input: any;
  try {
    let size = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 20_000) throw new Error("too large");
      chunks.push(chunk);
    }
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    json(response, 400, { error: "invalid_udp_request" });
    return;
  }
  if (input.address !== "localhost:3003" && input.address !== "127.0.0.1:3003") {
    json(response, 403, { error: "udp_target_not_allowed" });
    return;
  }
  if (process.env.NATIVE_RELAY_URL) {
    const relay = await fetch(`${process.env.NATIVE_RELAY_URL.replace(/\/$/, "")}/api/relay/udp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(7000),
    });
    const body = await relay.text();
    response.writeHead(relay.status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    response.end(body);
    return;
  }
  if (process.env.VERCEL) {
    json(response, 503, { error: "udp_relay_not_configured" });
    return;
  }
  let body: Buffer;
  try { body = Buffer.from(String(input.send_base64 || ""), "base64"); }
  catch {
    json(response, 400, { error: "invalid_udp_payload" });
    return;
  }
  if (!body.length || body.length > 16_384) {
    json(response, 400, { error: "invalid_udp_payload" });
    return;
  }
  const shouldRead = input.read !== false;
  const timeout = Math.max(50, Math.min(5000, Number(input.timeout) || 2000));
  const result = await new Promise((resolve) => {
    const socket = createSocket("udp4");
    const finish = (value: unknown) => {
      clearTimeout(timer);
      socket.close();
      resolve(value);
    };
    const timer = setTimeout(() => finish({ error: `TIMEOUT after ${timeout}ms` }), timeout);
    socket.once("error", (error) => finish({ error: error.message }));
    socket.once("message", (message) => finish({ response_base64: message.toString("base64"), received: message.length }));
    socket.send(body, 3003, "127.0.0.1", (error) => {
      if (error) finish({ error: error.message });
      else if (!shouldRead) finish({ response_base64: "", received: 0 });
    });
  });
  json(response, 200, result);
}

function startUdpCollector() {
  const socket = createSocket("udp4");
  socket.on("message", (message, remote) => {
    try {
      const telemetry = { ...JSON.parse(message.toString()), duplicate: false };
      socket.send(JSON.stringify(telemetry), remote.port, remote.address);
    } catch {
      socket.send(JSON.stringify({ error: "invalid telemetry datagram" }), remote.port, remote.address);
    }
  });
  socket.bind(3003, "127.0.0.1", () => console.log("UDP challenge collector: 127.0.0.1:3003"));
  return socket;
}

function handleChallenge(response: any, url: URL) {
  const day = Number(url.searchParams.get("day"));
  const path = url.searchParams.get("path") || "/";
  const pathname = new URL(path, "http://challenge.local").pathname;
  const responses: Record<number, { status: number; body: string; type?: string }> = {
    1: pathname === "/api/products"
      ? { status: 200, body: JSON.stringify([{ sku: "SKU-42", name: "Load tester hoodie", price: 42 }]) }
      : pathname === "/api/checkout"
        ? { status: 201, body: JSON.stringify({ orderId: "ord_1024", status: "paid", total: 42, payment: { transactionId: "txn_1024" } }) }
        : { status: 404, body: JSON.stringify({ code: "NOT_FOUND", message: `Cannot ${pathname}` }) },
    2: { status: 200, body: JSON.stringify({ accountId: "acc_1024", balance: 1250.5, currency: "USD" }) },
    3: { status: 201, body: JSON.stringify({ paymentId: "pay_1024", status: "pending" }) },
    4: { status: 200, body: JSON.stringify({ data: { search: [{ id: "SKU-42", name: "Load tester hoodie", stock: 42 }] } }) },
    8: { status: 200, type: "text/event-stream; charset=utf-8", body: 'data: {"delta":{"content":"Checkout CPU saturation."}}\n\ndata: {"usage":{"prompt_tokens":24,"completion_tokens":4}}\n\ndata: [DONE]' },
  };
  const result = responses[day] || { status: 404, body: JSON.stringify({ code: "NOT_FOUND", message: `Challenge ${day} endpoint is not available` }) };
  response.writeHead(result.status, { "Content-Type": result.type || "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(result.body);
}

async function handleAuth(request: any, response: any, url: URL) {
  const match = url.pathname.match(/^\/api\/auth\/(github)(\/callback)?$/);
  if (!match) return false;
  const [, provider, callback] = match;
  const config = providerConfig(provider);
  if (!config) {
    json(response, 503, { error: `${provider}_oauth_not_configured` });
    return true;
  }
  if (!callback) {
    const returnTo = safeReturnTo(url.searchParams.get("return"));
    const state = signPayload({ provider, returnTo, expires: Date.now() + 600_000 });
    const redirect = new URL(config.authorizeUrl);
    redirect.searchParams.set("client_id", config.clientId);
    redirect.searchParams.set("redirect_uri", `${url.origin}/api/auth/${provider}/callback`);
    redirect.searchParams.set("response_type", "code");
    redirect.searchParams.set("state", state);
    redirect.searchParams.set("scope", config.scope);
    response.writeHead(302, { Location: redirect });
    response.end();
    return true;
  }
  const state = url.searchParams.get("state") || "";
  const pending = verifyPayload(state);
  const code = url.searchParams.get("code");
  if (!pending || pending.provider !== provider || !code) {
    json(response, 400, { error: "invalid_oauth_state" });
    return true;
  }
  try {
    const tokenResponse = await fetch(config.tokenUrl, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, code, redirect_uri: `${url.origin}/api/auth/${provider}/callback`, grant_type: "authorization_code" }),
    });
    if (!tokenResponse.ok) throw new Error(`Token exchange returned ${tokenResponse.status}`);
    const token = await tokenResponse.json();
    if (!token.access_token) throw new Error("OAuth provider returned no access token");
    const profile = await github("/user", token.access_token);
    const login = profile.login;
    if (!login) throw new Error("OAuth provider returned no username");
    const session = sealSession({ provider, login, githubToken: token.access_token, expires: Date.now() + 604_800_000 });
    response.writeHead(302, { Location: pending.returnTo, "Set-Cookie": sessionCookie(session) });
    response.end();
  } catch (error) {
    console.error(`[oauth:${provider}]`, error instanceof Error ? error.message : error);
    response.writeHead(302, { Location: `${pending.returnTo}${pending.returnTo.includes("?") ? "&" : "?"}auth=error` });
    response.end();
  }
  return true;
}

const mimeTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".md": "text/markdown; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
};

export async function handleRequest(request: any, response: any) {
  const protocol = request.headers["x-forwarded-proto"] || "http";
  const url = new URL(request.url || "/", `${protocol}://${request.headers.host || "localhost"}`);
  try {
    if (url.pathname === "/api/health") {
      json(response, 200, { status: "ok", oauth: providers(), udpRelay: Boolean(process.env.NATIVE_RELAY_URL) || !process.env.VERCEL, relayUrl: process.env.PUBLIC_RELAY_URL || null });
      return;
    }
    if (url.pathname === "/api/auth/session") {
      const session = requestSession(request);
      json(response, 200, { user: session ? { provider: session.provider, login: session.login } : null, providers: providers() });
      return;
    }
    if (url.pathname === "/api/auth/logout" && request.method === "POST") {
      response.writeHead(204, { "Set-Cookie": "aol_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" });
      response.end();
      return;
    }
    if (url.pathname === "/api/challenge") {
      handleChallenge(response, url);
      return;
    }
    if (url.pathname === "/api/relay/udp") {
      await handleUdpRelay(request, response);
      return;
    }
    if (url.pathname === "/api/submissions") {
      if (request.method === "POST" && !sameOrigin(request, url)) {
        json(response, 403, { error: "cross_origin_request_rejected" });
        return;
      }
      await handleSubmissions(request, response);
      return;
    }
    if (url.pathname === "/api/leaderboard") {
      await handleLeaderboard(request, response);
      return;
    }
    if (await handleAuth(request, response, url)) return;
  } catch (error) {
    console.error("[api]", error instanceof Error ? error.message : error);
    const status = error instanceof ApiError ? error.status : 502;
    const code = error instanceof ApiError ? error.code : "github_api_error";
    const retryAfter = error instanceof ApiError ? error.retryAfter : undefined;
    json(response, status, { error: code }, retryAfter ? { "Retry-After": String(retryAfter) } : {});
    return;
  }

  try {
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/") pathname = "/index.html";
    const filePath = resolve(root, `.${pathname}`);
    if (!filePath.startsWith(`${root}${sep}`) || pathname.startsWith("/server/") || pathname.split("/").some((part) => part.startsWith("."))) {
      json(response, 404, { error: "not_found" });
      return;
    }
    if (!(await stat(filePath)).isFile()) throw new Error("Not a file");
    const content = await readFile(filePath);
    response.writeHead(200, { "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream", "Cache-Control": "no-cache", "Cross-Origin-Embedder-Policy": "require-corp", "Cross-Origin-Opener-Policy": "same-origin" });
    response.end(content);
  } catch {
    json(response, 404, { error: "not_found" });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startUdpCollector();
  createServer(handleRequest).listen(port, () => {
    console.log(`Advent of Load: http://localhost:${port}`);
    console.log(`OAuth providers: ${Object.entries(providers()).filter(([, enabled]) => enabled).map(([name]) => name).join(", ") || "demo mode"}`);
  });
}
