# Advent of Load 2026—2027

Standalone website mock for 24 hands-on load testing and SRE challenges powered by PerfScale OSS.

- Primary repository: `github.com/perfscale/advent-of-load-2026-2027`
- Russian mirror: `gitflic.ru/project/perfscale/advent-of-load-2026-2027`
- Public sites: `perfscale.su` (English) and `perfscale.ru` (Russian)

PerfScale OSS links to this independent season project. Challenge submissions use issues in the GitHub repository; GitFlic mirrors the project rather than maintaining a second submission queue.

## Preview

```sh
cd server
pnpm start
```

Open http://localhost:4173. Node 22.6+ runs `index.ts` directly, so there is no build step and no runtime package installation.

The mock uses plain HTML, CSS, and JavaScript with no build step or runtime dependencies. It includes responsive layouts, challenge filters, eight detailed challenge briefs, a simulated WebContainer workspace, GitHub submission handoff, and progress saved in browser local storage.

## Authentication and submissions

The sign-in dialog supports GitHub and GitFlic user journeys. **OAuth is simulated in this static preview**: no credentials or access tokens are collected, and the demo identity is stored only in browser local storage.

After sign-in, **Submit result** prepares a GitHub issue containing the report URL, findings, and current `challenge.yaml`, `baseline.yaml`, and `config.yaml`. It opens a new tab for the participant to review and publish; the static site never publishes silently.

The TypeScript server exposes `GET /api/auth/session`, `GET /api/auth/github`, `GET /api/auth/gitflic`, provider callbacks, `POST /api/auth/logout`, and `GET /api/health`. OAuth uses a short-lived state, exchanges the authorization code on the server, and stores only a random session ID in an HttpOnly cookie. OAuth access tokens are not sent to browser code.

Set credentials through environment variables before `pnpm start`; see `server/.env.example`. GitHub uses its standard OAuth endpoints and the `read:user` scope. GitFlic endpoint URLs and scope are configurable until the application credentials and provider settings are available. Without credentials, configured-provider checks return `503` and the UI remains in local demo mode. Client secrets must never be added to static files or committed to Git.

## Locales

English and Russian are included. `perfscale.su` defaults to English and `perfscale.ru` to Russian. Use the EN/RU switcher or `?lang=en` / `?lang=ru` to override the domain default. The selected locale is saved in browser local storage.

## Domain routing and hosting

- `perfscale.su`: Vercel hosting, GitHub OAuth, and submissions in `Perfscale/advent-of-load-2026-2027` with `submission` and `day-N` labels.
- `perfscale.ru`: Amvera hosting, GitFlic OAuth, and submissions in the GitFlic mirror.
- For local routing tests, use `?submission=github` or `?submission=gitflic`.

`vercel.json` and `api/[...path].ts` expose the OAuth API as a Vercel Node.js 22 function. `amvera.yml` runs the same TypeScript server on Amvera. OAuth state and sessions are HMAC-signed so they do not depend on a single serverless instance. Set a strong random `SESSION_SECRET` in both production environments.

### OAuth application settings

GitHub callback for the international deployment:

```text
https://perfscale.su/api/auth/github/callback
```

GitFlic callback for the Russian deployment:

```text
https://perfscale.ru/api/auth/gitflic/callback
```

For local development, use a separate OAuth app with `http://localhost:4173/api/auth/<provider>/callback`. Configure the client ID/secret shown in `server/.env.example` in Vercel and Amvera environment settings, never in the repository.

GitFlic issue creation currently opens `/issue/create` and copies the submission to the clipboard. Direct prefill/API creation can be enabled after the mirror and its API credentials are available. Add `submission` and the corresponding `day-N` label when publishing.
