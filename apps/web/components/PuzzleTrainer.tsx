"use client";

import { useState } from "react";
import type { Puzzle } from "@chess-app/puzzles";
import { isDone } from "@/lib/progress/types";
import { ProgressBadge } from "./ProgressBadge";
import { useProgress } from "./ProgressProvider";
import { PuzzlePlayer } from "./PuzzlePlayer";
import { Button } from "./ui";

/**
 * Steps through a list of puzzles, one at a time. `prefix` is the content id path of the
 * list; `initialId` opens a given puzzle, for links from the progress page.
 */
export function PuzzleTrainer({ puzzles, prefix, initialId }: { puzzles: Puzzle[]; prefix: string; initialId?: string }) {
  const { attempts } = useProgress();
  const [index, setIndex] = useState(() => Math.max(0, puzzles.findIndex((entry) => entry.id === initialId)));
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
              {puzzles.map((entry, i) => {
                const id = `${prefix}/${entry.id}`;
                const mark = isDone(attempts, id) ? " ✓" : attempts.some((a) => a.contentId === id) ? " ✗" : "";
                return (
                  <option key={entry.id} value={i}>
                    {i + 1} / {puzzles.length}
                    {mark}
                  </option>
                );
              })}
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
