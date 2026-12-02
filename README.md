# Private Movie

A self-hosted private media streaming platform and catalog with web and Android TV clients, built as a high-performance monorepo using Bun, Elysia, and React.

## Tech Stack

- **Runtime & Monorepo**: [Bun](https://bun.sh), [Turborepo](https://turbo.build/)
- **Backend (`apps/backend`)**: [Elysia](https://elysiajs.com), [Drizzle ORM](https://orm.drizzle.team/), PostgreSQL, S3/B2 Object Storage
- **Web Client (`apps/web`)**: React 19, [Vite](https://vite.dev), [TanStack Router](https://tanstack.com/router), [TanStack Query](https://tanstack.com/query), Tailwind CSS, Radix UI, Zustand
- **TV Client (`apps/android-tv`)**: Kotlin, Jetpack Compose for TV, AndroidX Leanback (API 30–35)
- **Scraping & Storage (`packages/media-scraper`, `packages/media-service`)**: Cheerio, Playwright, TMDB API, S3/B2 Object Storage
- **Testing**: Vitest, React Testing Library

## Architecture

This monorepo strictly follows the **Deep Modules** architecture to keep context boundaries clean and prevent tight coupling:

- **Elysia Backend**: Modules expose domain services via `src/modules/<feature>/index.ts` and HTTP plugins via colocated `http.ts`. Routes are composed through a central `createApp(deps)` factory in `src/app.ts`. Module internals (`internal/`) remain strictly private.
- **React Frontend**: Feature modules expose UI components and custom hooks via public entrypoints (`src/modules/<feature>/index.ts`). Local state (Zustand stores) and UI subcomponents stay in `internal/`. Routes under `src/routes/` serve as thin composition roots.
- **Android TV**: Features map to screen composables and view models in `src/main/java/com/privatemovie/tv/modules/<feature>/` with subcomponents in `internal/`, composed via `AppNavigation.kt`.

See [`AGENTS.md`](./AGENTS.md), [`ARCHITECTURE.md`](./ARCHITECTURE.md), and [`docs/decision-log/`](./docs/decision-log/README.md) for full architecture rules, monorepo codemaps, and architecture decisions.

```mermaid
flowchart TD

subgraph group_clients["Client Applications"]
node_web["Web Client"]
node_tv["Android TV"]
node_webwatch["Browse And Watch"]
node_webadmin["Catalog Admin"]
node_webstorage["Storage Admin"]
node_tvnav["TV Navigation<br/>[AppNavigation.kt]"]
end

subgraph group_api["Backend API"]
node_backend["HTTP API Server<br/>[app.ts]"]
node_auth["Authentication"]
node_catalogapi["Catalog API"]
node_episodeapi["Episode Ingest API"]
node_mediaapi["Media API"]
node_storageapi["Storage API"]
end

subgraph group_media["Media Services"]
node_mediaservice["Media Service"]
node_scraper["Media Scraper"]
node_seed["Ingestion And Enrichment"]
node_contracts["API Contracts"]
end

subgraph group_data["Catalog And Storage"]
node_db[("PostgreSQL Catalog")]
node_s3service["S3 Storage Service"]
end

node_viewer(("Viewer"))
node_admin(("Administrator"))
node_postgres[("PostgreSQL")]
node_s3[("S3-Compatible Storage")]
node_tmdb["TMDB"]
node_source["Remote Media Sources"]

node_viewer -->|"uses"| node_web
node_viewer -->|"uses"| node_tv
node_admin -->|"uses"| node_web
node_web -->|"offers browsing"| node_webwatch
node_web -->|"offers catalog management"| node_webadmin
node_web -->|"offers storage management"| node_webstorage
node_tv -->|"navigates screens"| node_tvnav
node_webwatch -->|"requests catalog and playback"| node_backend
node_tvnav -->|"requests media data"| node_backend
node_webadmin -->|"submits ingestion"| node_episodeapi
node_webstorage -->|"manages storage"| node_storageapi
node_backend -->|"dispatches routes"| node_auth
node_backend -->|"dispatches routes"| node_catalogapi
node_backend -->|"dispatches routes"| node_episodeapi
node_backend -->|"dispatches routes"| node_mediaapi
node_backend -->|"dispatches routes"| node_storageapi
node_episodeapi -->|"ingests media"| node_mediaservice
node_mediaapi -->|"resolves playback"| node_mediaservice
node_storageapi -->|"manages objects"| node_mediaservice
node_episodeapi -->|"reads episode records"| node_db
node_mediaservice -->|"reads and writes catalog"| node_db
node_db -->|"persists data"| node_postgres
node_mediaservice -->|"uses storage operations"| node_s3service
node_s3service -->|"uploads and retrieves objects"| node_s3
node_contracts -->|"defines shared API types"| node_web
node_contracts -->|"defines shared API types"| node_backend
node_seed -.->|"enriches metadata"| node_tmdb
node_seed -.->|"uses scraping utilities"| node_scraper
node_scraper -.->|"scrapes media sources"| node_source
node_seed -.->|"imports catalog data"| node_db
node_mediaservice -.->|"fetches remote streams"| node_source
```

## Project Structure

```
├── apps/
│   ├── android-tv/    # Android TV client (Kotlin + Jetpack Compose for TV)
│   ├── backend/       # Elysia HTTP API server (auth, streaming, media, storage)
│   └── web/           # React 19 web application (Vite + TanStack Router)
├── packages/
│   ├── config-vitest/ # Shared Vitest base configurations
│   ├── contracts/     # Shared DTOs, schemas, and OpenAPI contracts
│   ├── db/            # Drizzle schema, migrations, and database client
│   ├── media-scraper/ # Cheerio and Playwright scraper utilities
│   └── media-service/ # Media processing, S3/B2 storage, and stream resolution
├── docker-compose.yml # Docker deployment configuration
└── AGENTS.md          # Architecture and agent development protocol
```

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) (`>=1.3.14 <2`)
- [PostgreSQL](https://www.postgresql.org/) (v17 recommended, or via Docker)
- [Android Studio / Android SDK](https://developer.android.com/studio) (API 30+, optional for Android TV client)

### 1. Install Dependencies

```bash
bun install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and fill in your configuration:

```bash
cp .env.example .env
```

Key environment variables:

- `DATABASE_URL`: PostgreSQL connection string
- `JWT_SECRET`: Secret key for authentication tokens
- `PORT`: Backend server port (default: `3000`)
- `CORS_ORIGIN`: Allowed origins (e.g. `http://localhost:5173`)
- `VITE_API_URL`: Backend URL for the web client (default: `http://localhost:3000`)
- `TMDB_API_KEY`: The Movie Database API Bearer token for metadata enrichment
- `S3_*`: (Optional) S3 / Backblaze B2 credentials for direct video uploads and streaming

### 3. Setup Database

Apply migrations and seed initial data:

```bash
bun run db:migrate
bun run db:seed
```

### 4. Run Development Servers

Start all applications concurrently:

```bash
bun run dev
```

Or start specific apps individually:

```bash
bun run dev:backend   # Starts Elysia backend on port 3000
bun run dev:web       # Starts Vite dev server on port 5173
```

For the Android TV app, open `apps/android-tv` in Android Studio or compile debug APK via:

```bash
cd apps/android-tv && ./gradlew assembleDebug
```

## Testing

Tests use Vitest across workspaces.

> **Note**: Never run bare `bun test` as Bun invokes its own test runner without Vitest configuration. Always run tests using the workspace-aware scripts:

```bash
# Run all unit tests across the monorepo
bun run test

# Run tests for specific workspaces
bun run test:backend
bun run test:web
bun run test:android-tv
bun run test:media-service
bun run test:media-scraper
bun run test:db
bun run test:contracts

# Run backend integration tests (requires running PostgreSQL)
bun run test:integration
```

For targeted TDD test runs:

```bash
bun run test:web -- -- test/unit/<feature>/<name>.test.ts
bun run test:backend -- -- test/unit/<feature>/<name>.test.ts
```

Refer to [`AGENTS.md`](./AGENTS.md) for full testing conventions, silent mode flags, and debugging options.

## Build & Code Quality

```bash
bun run build           # Build all applications and packages
bun run typecheck       # Typecheck all TypeScript code
bun run lint            # Lint all workspaces
bun run verify          # Typecheck + lint every workspace except Android TV (same as pre-push)
bun run verify:android  # Typecheck + lint apps/android-tv via Gradle (manual; needs Android SDK)
bun run clean           # Clean build outputs
```

Commits are gated by Husky + lint-staged — one app per commit, formatting/ESLint on staged files, typecheck on push (see [`AGENTS.md`](./AGENTS.md#commits)).

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the workflow, conventions, and quality gates.

## License

Copyright (C) 2026 Titan Aprilian. Licensed under the [GNU AGPLv3](./LICENSE) (`AGPL-3.0-only`).

In plain terms: you may use, modify, and self-host this project, including commercially. If you run a modified version as a network service, you must make its complete source code available to its users under AGPLv3.
