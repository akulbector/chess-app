import { books } from "@chess-app/content";
import { CardGrid, CardLink, PageTitle } from "@/components/ui";

export default function BooksPage() {
  return (
    <>
      <PageTitle title="Puzzle books" text="Work through a book chapter by chapter." />
      <CardGrid>
        {books.map((book) => (
          <CardLink
            key={book.id}
            href={`/books/${book.id}/${book.chapters[0]?.id ?? ""}`}
            title={book.title}
            text={book.description}
            meta={`${book.author} · ${book.chapters.length} chapter${book.chapters.length === 1 ? "" : "s"}`}
          />
        ))}
      </CardGrid>
    </>
  );
}
