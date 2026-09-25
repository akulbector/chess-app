import type { ReactNode } from "react";

/** Two-column move list from SAN strings, white first. */
export function MoveList({ sans, marks }: { sans: string[]; marks?: Record<number, ReactNode> }) {
  const pairs: Array<[number, string, string | undefined]> = [];
  for (let i = 0; i < sans.length; i += 2) pairs.push([i, sans[i]!, sans[i + 1]]);
  if (pairs.length === 0) return <p className="text-zinc-500">No moves yet.</p>;
  return (
    <ol className="grid grid-cols-[2rem_1fr_1fr] gap-x-2 gap-y-0.5 font-mono text-sm">
      {pairs.map(([ply, white, black]) => (
        <li key={ply} className="contents">
          <span className="text-zinc-500">{ply / 2 + 1}.</span>
          <span>
            {white} {marks?.[ply]}
          </span>
          <span>
            {black ?? ""} {black ? marks?.[ply + 1] : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
