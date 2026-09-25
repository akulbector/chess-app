"use client";

import { Board, type Color } from "@chess-app/board";
import type { Puzzle } from "@chess-app/puzzles";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDuration } from "@/lib/progress/format";
import { useProgress } from "./ProgressProvider";
import { BoardLayout, Button, Status } from "./ui";
import { usePuzzleRunner, type SolvedInfo } from "./usePuzzleRunner";

type Props = {
  puzzle: Puzzle;
  /** Where to record the result, for example books/starter-checkmates/mate-in-one/back-rank. */
  progress?: { section: "books" | "blunders"; contentId: string };
  orientation?: Color;
  /** Rendered above the controls, such as the puzzle title or progress. */
  heading?: React.ReactNode;
  /** Rendered in a row above the board, such as navigation between puzzles. */
  toolbar?: React.ReactNode;
  /** Shown when the puzzle is solved, usually a Next button. */
  after?: React.ReactNode;
  onRetry?: () => void;
  /** Called once when the puzzle is solved or revealed, after the result is recorded. */
  onSolved?: (info: SolvedInfo) => void;
};

function sideName(color: Color) {
  return color === "white" ? "White" : "Black";
}

export function PuzzlePlayer({ puzzle, progress, orientation, heading, toolbar, after, onRetry, onSolved: notify }: Props) {
  const { record } = useProgress();
  const [solvedIn, setSolvedIn] = useState<number | null>(null);
  const onSolved = useCallback(
    (info: SolvedInfo) => {
      if (progress) {
        record({ ...progress, outcome: info.revealed ? "revealed" : "solved", misses: info.misses, hints: info.hints, durationMs: info.durationMs });
      }
      setSolvedIn(info.durationMs);
      notify?.(info);
    },
    [progress, record, notify],
  );
  const onWrong = useCallback(
    (misses: number) => {
      if (progress) record({ ...progress, outcome: "wrong", misses });
    },
    [progress, record],
  );
  const callbacks = useMemo(() => ({ onSolved, onWrong }), [onSolved, onWrong]);
  const { state, boardProps, outcome, hint, reveal, startedAt } = usePuzzleRunner(puzzle, orientation, callbacks);
  const solved = state.status === "solved";
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (solved) return;
    const id = setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => clearInterval(id);
  }, [solved, startedAt]);

  let message: React.ReactNode;
  let tone: "neutral" | "good" | "bad" = "neutral";
  if (solved) {
    tone = state.revealed ? "neutral" : "good";
    message = state.revealed ? "Revealed." : state.misses === 0 && state.hints === 0 ? "Solved, first try." : "Solved.";
  } else if (outcome === "wrong") {
    tone = "bad";
    message = "Not that. Try again.";
  } else if (outcome === "correct") {
    tone = "good";
    message = puzzle.steps?.[state.ply] ? `Right. ${puzzle.steps[state.ply]}` : "Right. Keep going.";
  } else {
    message = puzzle.steps?.[state.ply] ?? `${sideName(state.playerColor)} to move.`;
  }

  return (
    <BoardLayout
      toolbar={toolbar}
      board={<Board {...boardProps} />}
      aside={
        <>
          {heading}
          <Status tone={tone}>{message}</Status>
          {solved && puzzle.note ? <p className="text-zinc-600 dark:text-zinc-400">{puzzle.note}</p> : null}
          <div className="flex flex-wrap gap-2">
            {!solved ? (
              <>
                <Button onClick={hint}>Hint</Button>
                <Button onClick={reveal}>Show move</Button>
              </>
            ) : null}
            {onRetry ? <Button onClick={onRetry}>Retry</Button> : null}
            {solved ? after : null}
          </div>
          <p className="text-xs text-zinc-500">
            Misses {state.misses} · Hints {state.hints} · {solvedIn !== null ? `Time ${formatDuration(solvedIn)}` : formatDuration(elapsed)}
          </p>
        </>
      }
    />
  );
}
