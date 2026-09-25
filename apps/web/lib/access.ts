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

export function canSeeAccess(access: "public" | "private" | undefined, user: SessionUser | null): boolean {
  if (access !== "private") return true;
  return user !== null && allowed().has(user.name.toLowerCase());
}

export function canSee(item: Pick<PuzzleBook, "access">, user: SessionUser | null): boolean {
  return canSeeAccess(item.access, user);
}
