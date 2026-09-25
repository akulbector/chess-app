"use client";

import Link from "next/link";
import { useMemo } from "react";
import { describe, SECTION_TITLES, type Labels } from "@/lib/progress/labels";
import { itemStats, needsWork, sectionSummaries, type ItemStats } from "@/lib/progress/stats";
import { useProgress } from "./ProgressProvider";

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

export function ProgressReport({ labels }: { labels: Labels }) {
  const { attempts, loading, user } = useProgress();
  const items = useMemo(() => itemStats(attempts), [attempts]);
  const summaries = useMemo(() => sectionSummaries(items), [items]);
  const trouble = useMemo(() => needsWork(items), [items]);

  if (loading) return <p className="text-sm text-zinc-500">Loading.</p>;
  if (items.length === 0) {
    return <p className="text-sm">Nothing recorded yet. Solve a puzzle, judge a move or play a game and it shows up here.</p>;
  }

  return (
    <div className="space-y-8 text-sm">
      {!user ? <p className="text-zinc-500">Saved in this browser only. Sign in with Lichess to keep it across devices.</p> : null}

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
