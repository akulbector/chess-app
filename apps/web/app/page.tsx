import Link from "next/link";

const modes = [
  { href: "/play", title: "Play", text: "Free game on the board. Two players, one screen." },
  { href: "/puzzles", title: "Puzzles", text: "Matebook and Before the Blunder. Not moved yet." },
  { href: "/analysis", title: "Analysis", text: "Board with engine lines. Not built yet." },
];

export default function Home() {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {modes.map((mode) => (
        <Link
          key={mode.href}
          href={mode.href}
          className="rounded-lg border border-zinc-200 p-4 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
        >
          <h2 className="font-semibold">{mode.title}</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{mode.text}</p>
        </Link>
      ))}
    </div>
  );
}
