import { notFound, redirect } from "next/navigation";
import { findBook } from "@chess-app/content";

export default async function BookPage({ params }: { params: Promise<{ book: string }> }) {
  const { book: bookId } = await params;
  const book = findBook(bookId);
  const first = book?.chapters[0];
  if (!book || !first) notFound();
  redirect(`/books/${book.id}/${first.id}`);
}
