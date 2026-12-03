import { createServer } from "node:http";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.env.PORT || 4173);
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const production = process.env.NODE_ENV === "production";
const sessionSecret = process.env.SESSION_SECRET || "advent-of-load-local-development-only";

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
  if (!clientId || !clientSecret || !["github", "gitflic"].includes(provider)) return null;
  const defaults = provider === "github"
    ? { authorizeUrl: "https://github.com/login/oauth/authorize", tokenUrl: "https://github.com/login/oauth/access_token", userUrl: "https://api.github.com/user", scope: "read:user" }
    : { authorizeUrl: process.env.GITFLIC_AUTHORIZE_URL, tokenUrl: process.env.GITFLIC_TOKEN_URL, userUrl: process.env.GITFLIC_USER_URL, scope: process.env.GITFLIC_OAUTH_SCOPE || "" };
  const config = { ...defaults, clientId, clientSecret };
  if (!config.authorizeUrl || !config.tokenUrl || !config.userUrl) return null;
  return config as OAuthProvider;
}

function providers() {
  return { github: Boolean(providerConfig("github")), gitflic: Boolean(providerConfig("gitflic")) };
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

function cookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => part.trim().split("=")).filter(([key, value]) => key && value).map(([key, ...value]) => [key, decodeURIComponent(value.join("="))]));
}

function sessionCookie(id: string) {
  return `aol_session=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${production ? "; Secure" : ""}`;
}

function json(response: any, status: number, body: unknown) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

function safeReturnTo(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

async function handleAuth(request: any, response: any, url: URL) {
  const match = url.pathname.match(/^\/api\/auth\/(github|gitflic)(\/callback)?$/);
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
    if (config.scope) redirect.searchParams.set("scope", config.scope);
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
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: `${url.origin}/api/auth/${provider}/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenResponse.ok) throw new Error(`Token exchange returned ${tokenResponse.status}`);
    const token = await tokenResponse.json();
    if (!token.access_token) throw new Error("OAuth provider returned no access token");
    const userResponse = await fetch(config.userUrl, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token.access_token}`, "User-Agent": "advent-of-load" },
    });
    if (!userResponse.ok) throw new Error(`User request returned ${userResponse.status}`);
    const profile = await userResponse.json();
    const login = profile.login || profile.username || profile.name;
    if (!login) throw new Error("OAuth provider returned no username");
    const session = signPayload({ provider, login, expires: Date.now() + 604_800_000 });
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
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  if (url.pathname === "/api/health") {
    json(response, 200, { status: "ok", oauth: providers() });
    return;
  }
  if (url.pathname === "/api/auth/session") {
    const session = verifyPayload(cookies(request.headers.cookie).aol_session);
    json(response, 200, { user: session || null, providers: providers() });
    return;
  }
  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    response.writeHead(204, { "Set-Cookie": "aol_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" });
    response.end();
    return;
  }
  if (await handleAuth(request, response, url)) return;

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
    response.writeHead(200, { "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream", "Cache-Control": "no-cache" });
    response.end(content);
  } catch {
    json(response, 404, { error: "not_found" });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createServer(handleRequest).listen(port, () => {
    console.log(`Advent of Load: http://localhost:${port}`);
    console.log(`OAuth providers: ${Object.entries(providers()).filter(([, enabled]) => enabled).map(([name]) => name).join(", ") || "demo mode"}`);
  });
}
