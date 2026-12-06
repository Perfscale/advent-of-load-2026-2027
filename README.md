# Advent of Load 2026—2027

Standalone season with 24 hands-on load-testing and SRE challenges powered by PerfScale OSS. PerfScale links to this independent project; authentication and submissions use GitHub, and production hosting uses Vercel.

- Repository: `github.com/perfscale/advent-of-load-2026-2027`
- Public site: `advent-of-load-2026-2027.perfscale.su`

## Preview

```sh
cd server
pnpm start
```

Open http://localhost:4173. Node 22.6+ runs `index.ts` directly, so there is no build step or runtime package installation. All challenge cards are unlocked on localhost for review.

The site uses plain HTML, CSS, and JavaScript. It includes responsive layouts, 24 complete English and Russian briefs, a browser workspace, GitHub submission handoff, and progress saved in browser local storage.

## PerfScale WASM 0.27

`vendor/perfscale-wasm-nodejs` contains the Node.js WASM runtime. `perfscale run -f <test.yaml> -c config.yaml` executes the native PerfScale step engine compiled to WebAssembly, including load schedules, checks, thresholds, and reporters. There is no timer-based fallback.

`npm run env:start` boots an isolated WebContainer with the challenge server and engine on the same localhost. The host bridge provides real WebSocket, TCP, NATS, and HTTP/2 gRPC transports. gRPC loads `.proto` sources and descriptor sets, discovers services through server reflection, and caches descriptors between calls. `std/report/arrow@v1` produces a binary Apache Arrow IPC stream that Explorer preserves and downloads without UTF-8 conversion. Custom WASM components remain native-only.

Day 17 uses real UDP datagrams through `POST /api/relay/udp` when WebContainer cannot open `node:dgram`. The persistent Node server runs the telemetry collector on `127.0.0.1:3003`; the relay accepts only that target, limits payloads/timeouts/rates, and never provides an HTTP simulation of the protocol. Vercel Functions cannot open UDP sockets, so production UDP requires `NATIVE_RELAY_URL` pointing to a persistent HTTPS deployment of `server/index.ts`. Set the same public URL as `PUBLIC_RELAY_URL` so WebContainers can reach it. For local browser tests, use the machine's LAN URL in `PUBLIC_RELAY_URL`; `localhost` resolves inside the container. Without a reachable relay Day 17 fails explicitly rather than producing a false pass.

Each challenge has an acceptance gate based on the generated `report@v1`: protocol steps, body assertions, failures, latency, and required artifacts. **System Stats → Inject incident** enables controlled latency/error injection; runtime counters are collected from the challenge process and protocols.

## Authentication and submissions

The sign-in dialog supports GitHub only. Without OAuth credentials, local preview mode uses a clearly identified demo identity stored in browser local storage.

After sign-in, **Submit result** publishes a GitHub issue through `POST /api/submissions` using the participant's OAuth token. The findings, acceptance evidence, and current `challenge.yaml`, `baseline.yaml`, and `config.yaml` are included. Only a successful GitHub response marks the day as submitted. Requests are same-origin JSON with a 256 KB limit. GitHub-backed hourly quotas apply per participant, and a stable submission ID makes retries return the existing issue instead of creating duplicates. Expired sessions and upstream rate limits retain the completed form and show a specific retry message. Local demo mode retains the explicit prefilled-issue handoff.

The TypeScript server exposes OAuth routes, `GET /api/health`, `GET /api/leaderboard`, and `GET`/`POST /api/submissions`. OAuth uses a short-lived signed state and exchanges the authorization code on the server. The GitHub token is AES-256-GCM encrypted inside the HttpOnly session cookie and is never exposed to browser code or session JSON.

The leaderboard aggregates public issues with `submission` and `day-N` labels. Verified submission days are restored to the signed-in participant from GitHub.

Set credentials through environment variables before `pnpm start`; see `server/.env.example`. GitHub uses its standard OAuth endpoints and the `read:user public_repo` scopes so the server can create issues on the participant's behalf. Client secrets must never be added to static files or committed to Git.

## Locales

English and Russian are included on the same deployment. Use the EN/RU switcher or `?lang=en` / `?lang=ru`; the selected locale is saved in browser local storage.

## Vercel and GitHub OAuth

`vercel.json` and `api/[...path].ts` expose the OAuth API as a Vercel Node.js 22 function. OAuth state and sessions are HMAC-signed so they do not depend on a single serverless instance. Set `SESSION_SECRET`, `GITHUB_CLIENT_ID`, and `GITHUB_CLIENT_SECRET` in the Vercel production environment.

GitHub OAuth application settings:

```text
Homepage URL:
https://advent-of-load-2026-2027.perfscale.su

Authorization callback URL:
https://advent-of-load-2026-2027.perfscale.su/api/auth/github/callback
```

For local development, use a separate OAuth app with `http://localhost:4173/api/auth/github/callback`.
