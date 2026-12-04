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

## PerfScale WASM 0.33

`vendor/perfscale-wasm` contains the `@perfscale/wasm-web` 0.33.0 runtime. `perfscale run -f <test.yaml> -c config.yaml` executes the real native PerfScale step engine compiled to WebAssembly, including its load schedules, checks, thresholds, and reporters. There is no timer-based fallback.

`npm run env:start` boots an isolated WebContainer and starts the challenge Node server on port 3000. `perfscale run` executes the Node.js WASM build inside the same container, so engine traffic stays on the container's localhost and does not depend on serverless request timeouts or browser CORS. COOP/COEP headers enable the container runtime, and both WASM targets are included in Vercel deployments. Protocols unsupported by the PerfScale WASM build itself still require a compatible external environment.

## Authentication and submissions

The sign-in dialog supports GitHub only. Without OAuth credentials, local preview mode uses a clearly identified demo identity stored in browser local storage.

After sign-in, **Submit result** publishes a GitHub issue through `POST /api/submissions` using the participant's OAuth token. The report URL, findings, and current `challenge.yaml`, `baseline.yaml`, and `config.yaml` are included. Only a successful GitHub response marks the day as submitted. Local demo mode retains the explicit prefilled-issue handoff.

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
