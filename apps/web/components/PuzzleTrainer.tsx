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
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold">
            {puzzle.title ?? `Puzzle ${index + 1}`}
            <ProgressBadge ids={[`${prefix}/${puzzle.id}`]} />
          </span>
          <span className="text-xs text-zinc-500">
            {index + 1} / {puzzles.length}
          </span>
        </div>
      }
      onRetry={() => setAttempt((n) => n + 1)}
      after={
        <>
          {index > 0 ? <Button onClick={() => setIndex(index - 1)}>Previous</Button> : null}
          {!last ? <Button onClick={() => setIndex(index + 1)}>Next</Button> : null}
          {last ? <Button onClick={() => setIndex(0)}>Start over</Button> : null}
        </>
      }
    />
  );
}
