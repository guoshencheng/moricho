# Repository Guidelines

## Project Structure & Module Organization
- `app/` hosts the Next.js App Router routes. Auth lives in `app/(auth)`, dashboards/editors in `app/(stories)` and `app/story`, and `app/api` holds route handlers.
- Reusable client components stay in `components/`; `components/ui` wraps shadcn primitives, and `components/ai` renders tool-call UX.
- `lib/` holds server utilities (`lib/db` for Prisma, `lib/ai` for prompt helpers, `lib/utils.ts` for formatting). Schemas and migrations live in `prisma/`; static assets in `public/`; shared types in `typings/`.

## Build, Test, and Development Commands
- `pnpm dev` boots the dev server with auth middleware; confirm the database is running first.
- `pnpm build` runs `prisma generate` and compiles the production bundle. Follow with `pnpm start` to serve the optimized build.
- Linting: `pnpm lint` (Next lint + Biome auto-fix), `pnpm lint:fix` to enable ESLint fix mode, `pnpm format` for formatting-only runs.
- Database changes: `pnpm db:migrate` to create/apply migrations, `pnpm db:generate` after schema edits, and `pnpm db:seed` to load defaults.

## Coding Style & Naming Conventions
- TypeScript strict mode is enforced; export explicit types for server actions, Prisma helpers, and route handlers.
- Biome and ESLint enforce 2-space indentation, single quotes, and compact JSX. Group Tailwind classes layout → spacing → color.
- Name React components and files in PascalCase (`StoryListClient`), hooks/utilities in camelCase, constants in SCREAMING_SNAKE_CASE, and prefer the `@/` alias for internal imports.

## Testing Guidelines
- Automated tests are not wired yet; introduce Vitest or Playwright alongside new logic (e.g., `lib/ai/__tests__/transformer.test.ts`).
- Note the command in your PR (e.g., `pnpm vitest run`) and cover edge cases for story generation, Prisma queries, and streaming responses.
- Until suites exist, sanity-check login, story creation, and chat streaming through `pnpm dev`, and record manual steps in your PR.

## Commit & Pull Request Guidelines
- Follow Conventional Commits (`feat(story): ...`, `refactor(chat): ...`) matching route groups or library scopes.
- Keep commits focused; separate schema migrations, prompt updates, and UI tweaks for easy review.
- Before opening a PR, run `pnpm lint` and `pnpm build`, explain user-facing impact, list env/migration steps, link issues, and attach screenshots for visual changes.

## Security & Configuration Tips
- Store secrets in `.env` (`DATABASE_URL`, `AUTH_SECRET`, AI provider keys, and default credential fallbacks). Never commit the file.
- Regenerate Prisma after env tweaks (`pnpm db:generate`) and restart the dev server so middleware reloads values.
- Use helpers in `lib/client-request.ts` and `lib/utils.ts` to avoid logging sensitive payloads.

## Language
- Please answer the question follow the language as user ask