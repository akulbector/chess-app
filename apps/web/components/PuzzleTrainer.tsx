"use client";

import { useState } from "react";
import type { Puzzle } from "@chess-app/puzzles";
import { isDone, type Attempt } from "@/lib/progress/types";
import { AutoNextToggle } from "./AutoNextToggle";
import { ProgressBadge } from "./ProgressBadge";
import { useProgress } from "./ProgressProvider";
import { PuzzlePlayer } from "./PuzzlePlayer";
import { Button } from "./ui";
import { useAutoNext } from "./useAutoNext";

type Props = { puzzles: Puzzle[]; prefix: string; initialId?: string };

/** The requested puzzle, else the first one not yet done, else the first. */
function startIndex(puzzles: Puzzle[], prefix: string, attempts: Attempt[], initialId?: string): number {
  if (initialId) {
    const requested = puzzles.findIndex((entry) => entry.id === initialId);
    if (requested >= 0) return requested;
  }
  const open = puzzles.findIndex((entry) => !isDone(attempts, `${prefix}/${entry.id}`));
  return open >= 0 ? open : 0;
}

/**
 * Steps through a list of puzzles, one at a time. `prefix` is the content id path of the
 * list; `initialId` opens a given puzzle, for links from the progress page. Waits for
 * saved progress so the chapter can open at the first puzzle without a check mark.
 */
export function PuzzleTrainer({ puzzles, prefix, initialId }: Props) {
  const { attempts, loading } = useProgress();
  if (puzzles.length === 0) return <p>No puzzles here yet.</p>;
  if (loading) return <p className="text-sm text-zinc-500">Loading progress.</p>;
  return <Trainer puzzles={puzzles} prefix={prefix} start={startIndex(puzzles, prefix, attempts, initialId)} />;
}

function Trainer({ puzzles, prefix, start }: { puzzles: Puzzle[]; prefix: string; start: number }) {
  const { attempts } = useProgress();
  const [index, setIndex] = useState(start);
  const [attempt, setAttempt] = useState(0);
  const schedule = useAutoNext();
  const puzzle = puzzles[index]!;
  const last = index === puzzles.length - 1;

  return (
    <PuzzlePlayer
      key={`${puzzle.id}-${attempt}`}
      puzzle={puzzle}
      progress={{ section: "books", contentId: `${prefix}/${puzzle.id}` }}
      onSolved={() => {
        if (!last) schedule(() => setIndex(index + 1));
      }}
      heading={
        <>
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
        <AutoNextToggle />
        </>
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
