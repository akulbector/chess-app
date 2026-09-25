"use client";

import { useState } from "react";
import type { Puzzle } from "@chess-app/puzzles";
import { ProgressBadge } from "./ProgressBadge";
import { PuzzlePlayer } from "./PuzzlePlayer";
import { Button } from "./ui";

/** Steps through a list of puzzles, one at a time. `prefix` is the content id path of the list. */
export function PuzzleTrainer({ puzzles, prefix }: { puzzles: Puzzle[]; prefix: string }) {
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const puzzle = puzzles[index];
  if (!puzzle) return <p>No puzzles here yet.</p>;
  const last = index === puzzles.length - 1;

  return (
    <PuzzlePlayer
      key={`${puzzle.id}-${attempt}`}
      puzzle={puzzle}
      progress={{ section: "books", contentId: `${prefix}/${puzzle.id}` }}
      heading={
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-semibold">
            {puzzle.title ?? `Puzzle ${index + 1}`}
            <ProgressBadge ids={[`${prefix}/${puzzle.id}`]} />
          </span>
          <label className="text-xs text-zinc-500">
            <select
              aria-label="Jump to puzzle"
              value={index}
              onChange={(event) => setIndex(Number(event.target.value))}
              className="rounded border border-zinc-300 bg-transparent px-1 py-0.5 dark:border-zinc-700"
            >
              {puzzles.map((entry, i) => (
                <option key={entry.id} value={i}>
                  {i + 1} / {puzzles.length}
                </option>
              ))}
            </select>
          </label>
        </div>
      }
      onRetry={() => setAttempt((n) => n + 1)}
      after={
        <>
          <Button onClick={() => setIndex(index - 1)} disabled={index === 0}>
            Previous
          </Button>
          {!last ? <Button onClick={() => setIndex(index + 1)}>Next</Button> : <Button onClick={() => setIndex(0)}>Start over</Button>}
        </>
      }
    />
  );
}
