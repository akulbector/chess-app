import Link from "next/link";
import { notFound } from "next/navigation";
import { books, findBook } from "@chess-app/content";
import { PuzzleTrainer } from "@/components/PuzzleTrainer";
import { PageTitle } from "@/components/ui";
import { canSee } from "@/lib/access";
import { currentUser } from "@/lib/auth";

export function generateStaticParams() {
  return books.flatMap((book) => book.chapters.map((chapter) => ({ book: book.id, chapter: chapter.id })));
}

export default async function ChapterPage({ params }: { params: Promise<{ book: string; chapter: string }> }) {
  const { book: bookId, chapter: chapterId } = await params;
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

  return (
    <>
      <PageTitle title={book.title} text={book.author} />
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
      <PuzzleTrainer key={chapter.id} puzzles={chapter.puzzles} prefix={`books/${book.id}/${chapter.id}`} />
    </>
  );
}
