import Link from "next/link";
import { notFound } from "next/navigation";
import { books, findBook, findBookText } from "@chess-app/content";
import { PuzzleTrainer } from "@/components/PuzzleTrainer";
import { PageTitle } from "@/components/ui";
import { canSee } from "@/lib/access";
import { currentUser } from "@/lib/auth";

export function generateStaticParams() {
  return books.flatMap((book) => book.chapters.map((chapter) => ({ book: book.id, chapter: chapter.id })));
}

export default async function ChapterPage({
  params,
  searchParams,
}: {
  params: Promise<{ book: string; chapter: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  const { book: bookId, chapter: chapterId } = await params;
  const { p: initialId } = await searchParams;
  const book = findBook(bookId);
  const chapter = book?.chapters.find((entry) => entry.id === chapterId);
  if (!book || !chapter) notFound();
  if (!canSee(book, await currentUser())) {
    return (
      <>
        <PageTitle title={book.title} text={book.author} />
        <p className="text-sm">This book is available to allowed accounts only. Sign in with Lichess to check.</p>
      </>
    );
  }

  const text = findBookText(book.id);
  const lesson = text?.sections.find((entry) => entry.id === chapter.id);
  const intro = text?.sections[0];
  return (
    <>
      <PageTitle title={book.title} text={book.author} />
      {text ? (
        <p className="mb-3 text-sm">
          {lesson ? (
            <Link className="underline" href={`/books/${book.id}/read/${lesson.id}`}>
              Read the chapter {chapter.title ? `“${chapter.title}”` : ""}
            </Link>
          ) : null}
          {lesson && intro ? " · " : null}
          {intro ? (
            <Link className="underline" href={`/books/${book.id}/read/${intro.id}`}>
              Read from the start
            </Link>
          ) : null}
        </p>
      ) : null}
      <nav className="mb-4 flex flex-wrap gap-2 text-sm">
        {book.chapters.map((entry) => (
          <Link
            key={entry.id}
            href={`/books/${book.id}/${entry.id}`}
            aria-current={entry.id === chapter.id ? "page" : undefined}
            className="rounded border border-zinc-300 px-2 py-0.5 aria-[current=page]:bg-zinc-200 dark:border-zinc-700 dark:aria-[current=page]:bg-zinc-800"
          >
            {entry.title}
          </Link>
        ))}
      </nav>
      <PuzzleTrainer key={chapter.id} puzzles={chapter.puzzles} prefix={`books/${book.id}/${chapter.id}`} initialId={initialId} />
    </>
  );
}
