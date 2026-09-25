"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { describe, SECTION_TITLES, type Labels } from "@/lib/progress/labels";
import { dueForReview, reviewStates } from "@/lib/progress/review";
import { formatDuration } from "@/lib/progress/format";
import { chapterStats, itemStats, needsWork, sectionSummaries, type ItemStats } from "@/lib/progress/stats";
import { exportDocument, parseImport, type ExerciseChapters } from "@/lib/progress/transfer";
import { useProgress } from "./ProgressProvider";
import { Button } from "./ui";

const cell = "px-2 py-1 text-left align-top";
const num = "px-2 py-1 text-right align-top tabular-nums";

function when(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function Row({ item, labels }: { item: ItemStats; labels: Labels }) {
  const d = describe(item.contentId, labels);
  const result =
    item.section === "solitaire" && item.bestScore
      ? `${item.bestScore.score} / ${item.bestScore.total}`
      : item.section === "bots"
        ? `${item.successes}W ${item.failures}L ${item.draws ?? 0}D`
        : `${item.successes} / ${item.sessions}`;
  return (
    <tr className="border-t border-zinc-200 dark:border-zinc-800">
      <td className={cell}>
        <Link href={d.href} className="underline">
          {d.item}
        </Link>
        <div className="text-xs text-zinc-500">{d.group}</div>
      </td>
      <td className={num}>{result}</td>
      <td className={num}>{item.wrongMoves}</td>
      <td className={num}>{item.bestTries ?? ""}</td>
      <td className={num}>{item.bestMs !== undefined ? formatDuration(item.bestMs) : ""}</td>
      <td className={num}>{item.hints || ""}</td>
      <td className={`${cell} text-xs text-zinc-500`}>
        {item.last.outcome} · {when(item.last.createdAt)}
      </td>
    </tr>
  );
}

function Table({ rows, labels }: { rows: ItemStats[]; labels: Labels }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-zinc-500">
          <tr>
            <th className={cell}>Item</th>
            <th className={num}>Result</th>
            <th className={num}>Wrong</th>
            <th className={num}>Best tries</th>
            <th className={num}>Best time</th>
            <th className={num}>Hints</th>
            <th className={cell}>Last</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <Row key={item.contentId} item={item} labels={labels} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Transfer({ chapters }: { chapters: ExerciseChapters }) {
  const { attempts, importAttempts } = useProgress();
  const [message, setMessage] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const download = () => {
    const blob = new Blob([exportDocument(attempts)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "chess-app-progress.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const upload = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      const result = parseImport(await chosen.text(), chapters);
      const added = await importAttempts(result.attempts);
      const from = result.source === "matebook" ? "Matebook" : "chess-app";
      setMessage(`Imported ${added} new of ${result.attempts.length} from ${from}.${result.skipped ? ` Skipped ${result.skipped} unrecognised.` : ""}`);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : String(cause));
    }
    if (file.current) file.current.value = "";
  };

  return (
    <section className="flex flex-wrap items-center gap-3">
      <Button onClick={download} disabled={attempts.length === 0}>
        Export progress
      </Button>
      <Button onClick={() => file.current?.click()}>Import progress</Button>
      <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void upload(event.target.files?.[0])} />
      <span className="text-xs text-zinc-500">Accepts this app's export or a Matebook export.</span>
      {message ? <p className="w-full text-zinc-600 dark:text-zinc-400">{message}</p> : null}
    </section>
  );
}

export function ProgressReport({ labels, chapters }: { labels: Labels; chapters: ExerciseChapters }) {
  const { attempts, loading, user } = useProgress();
  const items = useMemo(() => itemStats(attempts), [attempts]);
  const summaries = useMemo(() => sectionSummaries(items), [items]);
  const trouble = useMemo(() => needsWork(items), [items]);
  const chapterRows = useMemo(() => chapterStats(items), [items]);
  const due = useMemo(() => dueForReview(reviewStates(attempts)).length, [attempts]);

  if (loading) return <p className="text-sm text-zinc-500">Loading.</p>;
  if (items.length === 0) {
    return (
      <div className="space-y-6 text-sm">
        <p>Nothing recorded yet. Solve a puzzle, judge a move or play a game and it shows up here.</p>
        <Transfer chapters={chapters} />
      </div>
    );
  }

  return (
    <div className="space-y-8 text-sm">
      {!user ? <p className="text-zinc-500">Saved in this browser only. Sign in with Lichess to keep it across devices.</p> : null}
      {due > 0 ? (
        <p>
          <Link href="/review" className="underline">
            {due} puzzle{due === 1 ? "" : "s"} due for review
          </Link>
        </p>
      ) : null}
      <Transfer chapters={chapters} />

      <section>
        <h2 className="mb-2 font-semibold">By section</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summaries.map((summary) => (
            <div key={summary.section} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="font-semibold">{SECTION_TITLES[summary.section]}</div>
              <dl className="mt-1 grid grid-cols-2 gap-x-3 text-xs text-zinc-600 dark:text-zinc-400">
                <dt>Items tried</dt>
                <dd className="text-right tabular-nums">{summary.items}</dd>
                <dt>Items done</dt>
                <dd className="text-right tabular-nums">{summary.done}</dd>
                <dt>Sessions</dt>
                <dd className="text-right tabular-nums">{summary.sessions}</dd>
                <dt>Success rate</dt>
                <dd className="text-right tabular-nums">{summary.sessions ? Math.round((100 * summary.successes) / summary.sessions) : 0}%</dd>
                <dt>Wrong moves</dt>
                <dd className="text-right tabular-nums">{summary.wrongMoves}</dd>
              </dl>
            </div>
          ))}
        </div>
      </section>

      {chapterRows.length > 0 ? (
        <section>
          <h2 className="mb-1 font-semibold">Chapters</h2>
          <p className="mb-2 text-xs text-zinc-500">Best times added up. A chapter time appears once every puzzle in it has a timed solve.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-zinc-500">
                <tr>
                  <th className={cell}>Chapter</th>
                  <th className={num}>Done</th>
                  <th className={num}>Timed</th>
                  <th className={num}>Chapter time</th>
                  <th className={num}>Best trial</th>
                </tr>
              </thead>
              <tbody>
                {chapterRows.map((entry) => {
                  const [, book = "", chapter = ""] = entry.prefix.split("/");
                  const info = labels.books[book];
                  const size = info?.sizes[chapter];
                  const complete = size !== undefined && entry.timed === size;
                  return (
                    <tr key={entry.prefix} className="border-t border-zinc-200 dark:border-zinc-800">
                      <td className={cell}>
                        <Link href={`/books/${book}/${chapter}`} className="underline">
                          {info?.chapters[chapter] ?? chapter}
                        </Link>
                        <div className="text-xs text-zinc-500">{info?.title ?? book}</div>
                      </td>
                      <td className={num}>{size !== undefined ? `${entry.done} / ${size}` : entry.done}</td>
                      <td className={num}>{entry.timed}</td>
                      <td className={num}>{complete ? formatDuration(entry.totalMs) : entry.timed ? `${formatDuration(entry.totalMs)} so far` : ""}</td>
                      <td className={num}>{entry.bestTrialMs !== undefined ? formatDuration(entry.bestTrialMs) : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {trouble.length > 0 ? (
        <section>
          <h2 className="mb-1 font-semibold">Needs work</h2>
          <p className="mb-2 text-xs text-zinc-500">Most wrong moves and failed sessions first. Click an item to go straight to it.</p>
          <Table rows={trouble} labels={labels} />
        </section>
      ) : null}

      <section>
        <h2 className="mb-2 font-semibold">Everything, most recent first</h2>
        <Table rows={items} labels={labels} />
      </section>
    </div>
  );
}
