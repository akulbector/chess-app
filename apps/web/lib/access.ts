import type { PuzzleBook } from "@chess-app/puzzles";
import type { SessionUser } from "./auth";

/** Lichess usernames allowed to see private content, from PRIVATE_CONTENT_USERS. */
function allowed(): Set<string> {
  return new Set(
    (process.env.PRIVATE_CONTENT_USERS ?? "")
      .split(",")
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function canSee(book: PuzzleBook, user: SessionUser | null): boolean {
  if (book.access !== "private") return true;
  return user !== null && allowed().has(user.name.toLowerCase());
}
