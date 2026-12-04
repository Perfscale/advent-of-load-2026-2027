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

The in-memory host bridge connects engine file actions and reporters to workspace files. Browser restrictions still apply: targets need CORS access, and raw TCP/UDP, gRPC, SQL, and NATS actions require a compatible external environment. The vendored runtime is included in Vercel deployments.

## Authentication and submissions

The sign-in dialog supports GitHub only. Without OAuth credentials, local preview mode uses a clearly identified demo identity stored in browser local storage.

After sign-in, **Submit result** prepares a GitHub issue containing the report URL, findings, and current `challenge.yaml`, `baseline.yaml`, and `config.yaml`. It opens a new tab for the participant to review and publish; the site never publishes silently.

The TypeScript server exposes `GET /api/auth/session`, `GET /api/auth/github`, `GET /api/auth/github/callback`, `POST /api/auth/logout`, and `GET /api/health`. OAuth uses a short-lived signed state, exchanges the authorization code on the server, and stores the session in an HttpOnly cookie. OAuth access tokens are not sent to browser code.

Set credentials through environment variables before `pnpm start`; see `server/.env.example`. GitHub uses its standard OAuth endpoints and the `read:user` scope. Client secrets must never be added to static files or committed to Git.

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
