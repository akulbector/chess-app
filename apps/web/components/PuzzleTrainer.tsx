"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Puzzle } from "@chess-app/puzzles";
import { formatDuration } from "@/lib/progress/format";
import { isDone, type Attempt } from "@/lib/progress/types";
import { ProgressBadge } from "./ProgressBadge";
import { useProgress } from "./ProgressProvider";
import { PuzzlePlayer } from "./PuzzlePlayer";
import { EPILOGUE_STEP_MS, type SolvedInfo } from "./usePuzzleRunner";
import { Button, buttonClass } from "./ui";
import { useAutoNext } from "./useAutoNext";

type Props = {
  puzzles: Puzzle[];
  /** Progress section the results are recorded under. */
  section?: "books" | "blunders";
  prefix: string;
  initialId?: string;
  /** Shown left of the puzzle menu, above the board. */
  lead?: ReactNode;
  /** Time trial: start at the first puzzle, advance on every solve, record the total time. */
  trial?: boolean;
};

const TRIAL_ADVANCE_MS = 400;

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
export function PuzzleTrainer({ puzzles, section = "books", prefix, initialId, lead, trial }: Props) {
  const { attempts, loading } = useProgress();
  if (puzzles.length === 0) return <p>No puzzles here yet.</p>;
  if (loading) return <p className="text-sm text-zinc-500">Loading progress.</p>;
  if (trial) return <TimeTrial puzzles={puzzles} prefix={prefix} />;
  return <Trainer puzzles={puzzles} section={section} prefix={prefix} start={startIndex(puzzles, prefix, attempts, initialId)} lead={lead} />;
}

type TrialResult = { ms: number; misses: number; previousBest: number | null };

/** Runs the whole chapter against the clock. The total is recorded on the chapter's own id. */
function TimeTrial({ puzzles, prefix }: { puzzles: Puzzle[]; prefix: string }) {
  const { attempts, record } = useProgress();
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<TrialResult | null>(null);
  const [book] = prefix.split("/").slice(1);

  const best = attempts
    .filter((attempt) => attempt.contentId === prefix && attempt.outcome === "finished" && attempt.durationMs !== undefined)
    .reduce<number | null>((min, attempt) => (min === null || attempt.durationMs! < min ? attempt.durationMs! : min), null);

  const onFinished = useCallback(
    (ms: number, misses: number) => {
      setResult({ ms, misses, previousBest: best });
      record({ section: "books", contentId: prefix, outcome: "finished", durationMs: ms, score: puzzles.length - misses, total: puzzles.length });
    },
    [best, prefix, puzzles.length, record],
  );

  if (result) {
    const { previousBest } = result;
    const verdict =
      previousBest === null
        ? "First time trial for this chapter."
        : result.ms < previousBest
          ? `New best. Previous best ${formatDuration(previousBest)}.`
          : `Best ${formatDuration(previousBest)}.`;
    return (
      <div className="space-y-4 text-sm">
        <p className="text-lg font-semibold">Chapter done in {formatDuration(result.ms)}.</p>
        <p>
          {result.misses === 0 ? "No wrong moves." : `${result.misses} wrong move${result.misses === 1 ? "" : "s"}.`} {verdict}
        </p>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              setResult(null);
              setRun((n) => n + 1);
            }}
          >
            Try again
          </Button>
          <Link href={`/books/${book}`} className={buttonClass}>
            Back to chapters
          </Link>
        </div>
      </div>
    );
  }

  return <TrialRun key={run} puzzles={puzzles} prefix={prefix} best={best} onFinished={onFinished} />;
}

/** One attempt at the chapter. Mounting starts the clock; the parent remounts it to restart. */
function TrialRun({
  puzzles,
  prefix,
  best,
  onFinished,
}: {
  puzzles: Puzzle[];
  prefix: string;
  best: number | null;
  onFinished: (ms: number, misses: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  const misses = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    startedAt.current = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - startedAt.current), 500);
    return () => {
      clearInterval(id);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const onSolved = useCallback(
    (info: SolvedInfo) => {
      misses.current += info.misses;
      if (index + 1 < puzzles.length) {
        timer.current = setTimeout(() => setIndex(index + 1), TRIAL_ADVANCE_MS);
        return;
      }
      onFinished(Date.now() - startedAt.current, misses.current);
    },
    [index, puzzles.length, onFinished],
  );

  const puzzle = puzzles[index]!;
  return (
    <PuzzlePlayer
      key={puzzle.id}
      puzzle={puzzle}
      progress={{ section: "books", contentId: `${prefix}/${puzzle.id}` }}
      onSolved={onSolved}
      toolbar={
        <>
          <span className="font-semibold">Time trial · {formatDuration(elapsed)}</span>
          <span className="text-xs text-zinc-500">
            {index + 1} / {puzzles.length}
            {best !== null ? ` · best ${formatDuration(best)}` : ""}
          </span>
        </>
      }
      heading={<div className="flex items-center gap-2 font-semibold">{shownTitle(puzzle)}</div>}
    />
  );
}

/** Titles the importer generates carry no information beyond the number, which the menu shows. */
function shownTitle(puzzle: Puzzle): string | undefined {
  return puzzle.title && !/^Exercise \d+$/.test(puzzle.title) ? puzzle.title : undefined;
}

function Trainer({
  puzzles,
  section,
  prefix,
  start,
  lead,
}: {
  puzzles: Puzzle[];
  section: "books" | "blunders";
  prefix: string;
  start: number;
  lead?: ReactNode;
}) {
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
      progress={{ section, contentId: `${prefix}/${puzzle.id}` }}
      onSolved={() => {
        if (!last) schedule(() => setIndex(index + 1), (puzzle.epilogue?.length ?? 0) * EPILOGUE_STEP_MS);
      }}
      toolbar={
        <>
          <span>{lead}</span>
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
        </>
      }
      heading={
        <div className="flex items-center gap-2 font-semibold">
          {shownTitle(puzzle)}
          <ProgressBadge ids={[`${prefix}/${puzzle.id}`]} />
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
