# gateway-svn

Backend gateway for the Front-end Platform games — a [Hono](https://hono.dev) service running on [Bun](https://bun.sh).

Architecture docs live in the front-end-platform repo: `docs/multi-provider-gateway.html`,
`docs/crash-architecture.html`, `docs/Test Game Front API.md`.

## Getting started

```sh
bun install       # also installs the husky git hooks
bun run dev       # hot reload, http://localhost:3000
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
