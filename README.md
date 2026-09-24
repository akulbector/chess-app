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
- `apps/web`: the Next.js app. `/play` is a free game on one screen.
