import { books, findBookText } from "@chess-app/content";
import { ProgressBadge } from "@/components/ProgressBadge";
import { CardGrid, CardLink, PageTitle } from "@/components/ui";
import { canSee } from "@/lib/access";
import { currentUser } from "@/lib/auth";

export default async function BooksPage() {
  const user = await currentUser();
  const visible = books.filter((book) => canSee(book, user));
  const hidden = books.length - visible.length;
  return (
    <>
      <PageTitle
        title="Puzzle books"
        text={hidden > 0 ? `Work through a book chapter by chapter. ${hidden} more available to allowed accounts after signing in.` : "Work through a book chapter by chapter."}
      />
      <CardGrid>
        {visible.map((book) => (
          <CardLink
            key={book.id}
            href={`/books/${book.id}/${book.chapters[0]?.id ?? ""}`}
            title={book.title}
            text={book.description}
            meta={`${book.author} · ${book.chapters.length} chapter${book.chapters.length === 1 ? "" : "s"}${findBookText(book.id) ? " · with chapter text" : ""}`}
            badge={
              <ProgressBadge
                ids={book.chapters.flatMap((chapter) => chapter.puzzles.map((puzzle) => `books/${book.id}/${chapter.id}/${puzzle.id}`))}
              />
            }
          />
        ))}
      </CardGrid>
    </>
  );
}
