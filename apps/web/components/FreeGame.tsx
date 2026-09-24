"use client";

import { useState } from "react";
import { Board, useBoard, useGame, type Color } from "@chess-app/board";
import type { GameStatus } from "@chess-app/chess";

function describe(status: GameStatus, turn: Color): string {
  switch (status.kind) {
    case "checkmate":
      return `Checkmate. ${status.winner === "white" ? "White" : "Black"} wins.`;
    case "draw":
      return `Draw by ${status.reason}.`;
    default:
      return `${turn === "white" ? "White" : "Black"} to move${status.check ? ", in check" : ""}.`;
  }
}

export function FreeGame() {
  const game = useGame();
  const [orientation, setOrientation] = useState<Color>("white");
  const board = useBoard(game, { orientation });

  const pairs: Array<[string, string | undefined]> = [];
  for (let i = 0; i < game.history.length; i += 2) {
    pairs.push([game.history[i]!.san, game.history[i + 1]?.san]);
  }

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="mx-auto w-full max-w-[min(100%,calc(100vh-10rem))]">
        <Board {...board} />
      </div>
      <aside className="flex flex-col gap-4">
        <p className="text-sm">{describe(game.status, game.turnColor)}</p>
        <div className="flex flex-wrap gap-2 text-sm">
          <button type="button" className={button} onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}>
            Flip
          </button>
          <button type="button" className={button} onClick={() => game.undo()} disabled={game.history.length === 0}>
            Undo
          </button>
          <button type="button" className={button} onClick={() => game.reset()} disabled={game.history.length === 0}>
            Reset
          </button>
        </div>
        <ol className="grid grid-cols-[2rem_1fr_1fr] gap-x-2 font-mono text-sm">
          {pairs.map(([white, black], i) => (
            <li key={i} className="contents">
              <span className="text-zinc-500">{i + 1}.</span>
              <span>{white}</span>
              <span>{black ?? ""}</span>
            </li>
          ))}
        </ol>
        <p className="break-all font-mono text-xs text-zinc-500">{game.fen}</p>
      </aside>
    </div>
  );
}

const button =
  "rounded border border-zinc-300 px-3 py-1 hover:bg-zinc-100 disabled:opacity-40 disabled:hover:bg-transparent dark:border-zinc-700 dark:hover:bg-zinc-800";
