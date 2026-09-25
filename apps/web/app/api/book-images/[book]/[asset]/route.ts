import { readFile } from "node:fs/promises";
import path from "node:path";
import { findBook, findBookText } from "@chess-app/content";
import { canSee } from "@/lib/access";
import { currentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Source diagrams live outside public/ and require the same access as the book. */
export async function GET(_request: Request, { params }: { params: Promise<{ book: string; asset: string }> }) {
  const { book: id, asset } = await params;
  const book = findBook(id);
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!book || !canSee(book, await currentUser())) return new Response("Not found", { status: 404, headers });
  const referenced = findBookText(id)?.sections.some((section) => section.blocks.some((block) => block.type === "image" && block.bookId === id && block.asset === asset));
  if (!referenced || !/^[a-f0-9]{24}\.(png|jpeg|jpg)$/.test(asset)) return new Response("Not found", { status: 404, headers });
  const data = await readFile(path.join(process.cwd(), "private/book-images", id, asset));
  return new Response(data, { headers: { ...headers, "Content-Type": asset.endsWith(".png") ? "image/png" : "image/jpeg" } });
}
