# Contributing

Thanks for helping improve Private Movie. This guide links to the canonical docs instead of repeating them.

## Ways to contribute

- Report bugs or propose features through GitHub issues.
- Pick up issues labelled `good first issue` or `help wanted`.
- Improve `apps/web`, `apps/backend`, or `apps/android-tv`.
- Add tests or improve documentation.

## Local setup

Follow [Getting Started in `README.md`](./README.md#getting-started). Setup steps live only there.

## Architecture and conventions

Read these before a non-trivial change:

- [`AGENTS.md`](./AGENTS.md) for the repository rules.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) for system boundaries and the monorepo codemap.
- [`docs/DOMAIN.md`](./docs/DOMAIN.md) for domain models and invariants.

Key rules:

- **Deep Modules.** A feature's only export point is `src/modules/<feature>/index.ts`. Never import another feature's `internal/` directory.
- **Contracts first.** Start any API shape change in `packages/contracts/src/`, then implement the backend and clients.
- **One app per commit.** A commit touches at most one of `apps/web`, `apps/backend`, `apps/android-tv`. Husky and lint-staged enforce this. Do not bypass hooks with `--no-verify`.
- **Database.** Never run `db:push` or `db:migrate`. Edit the schema, run `bun run db:generate`, and leave the SQL for review. See [`packages/db/AGENTS.md`](./packages/db/AGENTS.md).
- **Tests.** Never run bare `bun test`. Use `bun run test:<pkg> -- -- <file>` for targeted runs.

## Quality gates

Run these before you open a PR:

```bash
bun run verify
bun run gate:check
bun run check:docs
bun run format
```

## Pull requests

Fill in [`.github/pull_request_template.md`](./.github/pull_request_template.md). Keep each PR focused and explain why the change is needed.

## AI-assisted contributions

AI tools are fine. Make the tool follow [`AGENTS.md`](./AGENTS.md), and verify every change locally. You are responsible for what you submit.

## Licensing

This project is licensed under `AGPL-3.0-only`. By submitting a pull request, you agree that your contribution is licensed under the same terms (inbound = outbound). No separate CLA is required.
