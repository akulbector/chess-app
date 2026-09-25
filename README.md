# chess-app

One frontend for puzzles, bots and analysis. Chessground draws the board, chess.js
enforces the rules, Next.js serves the app. See [PLAN.md](PLAN.md) for the layout and
the migration from the older repos.

## Develop

```bash
bun install
bun run dev        # http://localhost:3000
bun test
bun run typecheck
bun run lint
bun run build
```

## Packages

- `packages/chess`: helpers on chess.js with no React. Legal destinations for chessground,
  UCI and SAN conversion, game status.
- `packages/board`: the chessground wrapper. `Board` renders, `useGame` owns a chess.js
  instance, `useBoard` binds the two and handles promotion.
- `packages/puzzles`: the content types every section shares (puzzle, book, blunder set,
  visualization set, master game) and the puzzle runner state machine.
- `packages/bots`: the bot interface and the browser bots (random, and a material
  alpha-beta search at one, two and three plies). Remote bots implement the same interface.
- `packages/content`: the sample data, one entry per section. Its test replays every line
  with chess.js, so a bad FEN or an illegal move fails `bun test`.
- `apps/web`: the Next.js app. One route group per section: `/books`, `/blunders`,
  `/visualize`, `/bots`, `/solitaire`, and `/play` for a free board.

## Login and progress

Progress is always saved in the browser's localStorage. Signing in with Lichess also
stores it in Postgres, and anything recorded before signing in is uploaded on the next
visit. Lichess needs no app registration: the client id is any string, PKCE does the rest.

- `packages/db`: drizzle schema (`users`, `attempts`) and the Neon client. Migrations
  live in `packages/db/drizzle`; run `bun run --filter @chess-app/db migrate` with
  `DATABASE_URL` set to apply them.
- `apps/web/lib/auth.ts`: Auth.js with the Lichess provider. Needs `AUTH_SECRET`.
- `apps/web/lib/progress`, `apps/web/app/actions/progress.ts` and
  `components/ProgressProvider.tsx`: the store. Trainers call `record` from `useProgress`.

Environment variables: `DATABASE_URL`, `AUTH_SECRET`, optional `AUTH_LICHESS_ID`
(defaults to `chess-app`, shown on the Lichess consent screen). `vercel env pull
apps/web/.env.local` fetches them.

## Adding content

Each section is a list in `packages/content/src/index.ts`. Add a file next to the
existing one, export it, and append it to the list. The page and the trainer are
generic; nothing else changes. Run `bun test` to check the moves.
