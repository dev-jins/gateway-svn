# Gateway Service - Claude Code Configuration

## Project Overview

**gateway-svn** is the backend gateway for the Front-end Platform games: a **Hono** service running on **Bun**.

Read before changing architecture (docs live in the front-end-platform repo):

- `../front-end-platform/docs/multi-provider-gateway.html` — gateway proposal (multi-provider, mappers)
- `../front-end-platform/docs/crash-architecture.html` — crash family, gateway stream hub, SSE/WebSocket
- `../front-end-platform/docs/Test Game Front API.md` — the Game Front API contract

## Tech Stack

| Layer      | Technology                     | Status    |
| ---------- | ------------------------------ | --------- |
| Runtime    | Bun 1.2                        | installed |
| HTTP       | Hono 4                         | installed |
| TypeScript | 6.0, strict                    | installed |
| Testing    | `bun test`                     | installed |
| Linting    | Biome 2.5                      | installed |
| Commits    | Husky, commitlint, lint-staged | installed |
| Validation | Zod 4                          | installed |
| Storage    | Redis (sessions, idempotency)  | planned   |
| Audit      | Postgres round log             | planned   |

Planned dependencies are added together with the first code that uses them.

## API

| Method | Path                       | Family | What                                                                       |
| ------ | -------------------------- | ------ | -------------------------------------------------------------------------- |
| GET    | `/health`                  | —      | Liveness                                                                   |
| POST   | `/v1/launch`               | both   | `{ gameId, sessionKey, demo? }` → `{ launchToken, url, expiresAt }`        |
| POST   | `/v1/sessions`             | crash  | Bearer launchToken → canonical `CrashInit` with our session token          |
| POST   | `/v1/play`                 | crash  | Bearer session token, `CrashCommand` → `CrashCommandResult`; `requestId` dedup |
| GET    | `/v1/stream`               | crash  | Bearer session token, SSE; first event is always `snapshot`                |
| ANY    | `/api/v1/game/{token}/...` | slot   | Game API passthrough: launch token swapped for the provider sessionKey     |

- Canonical types and Provider A translation are **not** defined here: they are imported from
  `../front-end-platform/packages` (`@fep/protocol`, `@fep/mapper-provider-a`) via `tsconfig.json` `paths`. That repo
  must be checked out next to this one. Never copy those schemas into this repo.
- Connector A (crash) is the mapper's `createDirectCrashTransport` running server-side, one per gateway session.
- Errors use the canonical taxonomy (`src/config/error-codes.ts`): `{ code, severity, providerCode, message }`.
- Game registry (games, client ids, crash capabilities): `src/config/games.ts`.
- State is in-process (`createTtlMap`): one instance only until Redis lands.
- The gateway never decides outcomes, holds balances, or caches results beyond the idempotency window.

## Commands

```sh
bun install
cp .env.example .env        # set PROVIDER_A_API_URL
bun run dev                 # hot reload, http://localhost:3000
bun test
bun run typecheck           # tsc --noEmit
bun run format              # biome check --write
bun run format:check        # biome check
bun run format:check && bun run typecheck && bun test   # what must pass before merge
```

## Conventions

### Commit Messages

Conventional Commits enforced by commitlint + husky (`commitlint.config.mjs`):

```
<type>(<scope>): <description>
```

- **Scopes:** gateway, workspace, deps
- **Types:** feat, fix, chore, docs, refactor, style, ci, perf, test
- Max subject length: 64 characters
- New module/provider → add its name to `scope-enum`

### Branch Naming

```
<initials>/<type>/<name>
```

Example: `ech/feat/provider-a-mapper`, `ech/fix/session-timeout`

### Code Style

- **Formatter/linter:** Biome (`biome.json`); pre-commit runs it on staged files via lint-staged
- **Indent:** 4 spaces
- **Semicolons:** required
- **Quotes:** double quotes
- **Line width:** 120 characters
- **Trailing commas:** ES5
- **Import sorting:** via Biome `organizeImports` assist

### TypeScript

- Prefer `Type[]` over `Array<Type>`
- Strict mode enabled
- `moduleResolution: "bundler"`: relative imports have no extension — `./money`, not `./money.js`
- `types: ["node"]`, not `["bun"]`: Bun's `typeof fetch` adds `preconnect`, which breaks the shared packages'
  `fetch?: typeof fetch` options. Specs (`bun:test`) are excluded from `tsc` for the same reason
- Zod at the API edge, types via `z.infer`

### Layout

One export per file — never mix types, schemas, constants and logic in one file. Group by kind:

```
src/
├── index.ts            # Bun server entry (env → createApp)
├── app.ts              # createApp(deps): middleware + routers, testable without a server
├── routes/             # create-<name>-routes.ts — one Hono router per area
├── schemas/            # <name>.schema.ts — one Zod schema each
├── types/              # <name>.type.ts — one type each (z.infer types live here)
├── config/ | constants/
├── utils/              # one function each
└── errors/             # error classes
```

- Specs sit next to the file they test: `create-session.spec.ts`

### Testing

- `bun test`; test routes via `createApp({ env, fetch })` + `app.request()` with a fake provider `fetch` — no live server
- Keep the client-contract test: it drives the gateway with the crash client's own `createGatewayCrashTransport`
- Mock at network/infra boundaries (upstream providers, time, randomness)
- Coverage floor: 80%

### Tech Debt

Mark with: `TODO[techdebt]: <description and proposed solution>`

## Important Notes

- Never push directly to main
- format:check, typecheck and test must pass before merge
- Trunk-based development workflow
- No CI pipeline yet
- `docs/` is excluded from Biome — don't reformat it
