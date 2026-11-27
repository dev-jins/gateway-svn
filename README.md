# gateway-svn

Backend gateway for the Front-end Platform games — a [Hono](https://hono.dev) service running on [Bun](https://bun.sh).

Architecture docs live in the front-end-platform repo: `docs/multi-provider-gateway.html`,
`docs/crash-architecture.html`, `docs/Test Game Front API.md`.

Needs `../front-end-platform` checked out next to this repo: the canonical protocol (`@fep/protocol`) and the
Provider A mapper (`@fep/mapper-provider-a`) are imported from it, not copied.

## Getting started

```sh
bun install            # also installs the husky git hooks
cp .env.example .env   # PROVIDER_A_API_URL defaults to the 7Jins Postman mock
bun run dev            # hot reload, http://localhost:3000
```

The mock answers for sessionKeys `crash-demo` and `slot-demo`. Crash live events come from the Mercure stub the
mock points at (`localhost:4311`): run `bun run mock:mercure` in front-end-platform. Requests to try: the
**Gateway SVN** collection in the FreedX Postman workspace.

## API

| Method | Path                       | For            | What                                                     |
| ------ | -------------------------- | -------------- | -------------------------------------------------------- |
| POST   | `/v1/launch`               | lobby          | `{ gameId, sessionKey, demo? }` → `{ launchToken, url }` |
| POST   | `/v1/sessions`             | crash client   | Bearer launch token → canonical crash init               |
| POST   | `/v1/play`                 | crash client   | bet / cancelBet / cashout, deduplicated by `requestId`   |
| GET    | `/v1/stream`               | crash client   | SSE event stream, starts with a `snapshot`               |
| ANY    | `/api/v1/game/{token}/...` | slot client    | Game API passthrough, token swapped for the sessionKey   |
| GET    | `/health`                  | ops            | Liveness                                                 |

Games: `prov-a:crashone`, `prov-a:gameone` (`src/config/games.ts`).

### Pointing the games at the gateway

- **crashone:** set `VITE_GATEWAY_URL` to the gateway; open the URL `/v1/launch` returns (`?launchToken=…`).
- **gameone:** set `VITE_API_URL` to the gateway; open the URL `/v1/launch` returns (`?sessionKey=<launch token>`).

```sh
curl -X POST localhost:3000/v1/launch -H 'Content-Type: application/json' \
  -d '{"gameId":"prov-a:crashone","sessionKey":"crash-demo","demo":true}'
```

## Scripts

| Script                 | What it does                   |
| ---------------------- | ------------------------------ |
| `bun run dev`          | Start the server with hot reload |
| `bun test`             | Run tests                      |
| `bun run typecheck`    | `tsc --noEmit`                 |
| `bun run format`       | Biome format + lint, with fixes |
| `bun run format:check` | Biome format + lint, check only |

Before merge: `bun run format:check && bun run typecheck && bun test`.

## Contributing

- Branches: `<initials>/<type>/<name>`, e.g. `ech/feat/provider-a-mapper`
- Commits: Conventional Commits, `<type>(<scope>): <description>`, enforced by commitlint
  - Scopes: `gateway`, `workspace`, `deps`
  - Types: `feat`, `fix`, `chore`, `docs`, `refactor`, `style`, `ci`, `perf`, `test`
- Pre-commit runs Biome on staged files via lint-staged
- Never push directly to main

Full conventions: [CLAUDE.md](CLAUDE.md).
