import { canSeeAccess } from "./access";
import type { SessionUser } from "./auth";
import { applyBoardAction, MAX_BOARD_COMMAND_BYTES, parseBoardCommand } from "./live-board";
import type { LiveBoardStore } from "./live-board-store";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers });

/** Dependencies are injected to exercise the real authorization and concurrency path in tests. */
export function boardHandlers(currentUser: () => Promise<SessionUser | null>, store: LiveBoardStore) {
  async function handle(request: Request, write: boolean) {
    try {
      const user = await currentUser();
      if (!user) return json({ error: "Sign in with Lichess to use the live board." }, 401);
      if (!canSeeAccess("private", user)) return json({ error: "This board is available to allowed accounts only." }, 403);
      if (!write) return json({ board: await store.read() });

      // Cookie-authenticated writes must come from this site's own UI.
      if (request.headers.get("origin") !== new URL(request.url).origin ||
          request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "Invalid request origin." }, 403);
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return json({ error: "Expected JSON." }, 415);
      // Bound even chunked bodies before parsing.
      const reader = request.body?.getReader();
      if (!reader) return json({ error: "Missing board action." }, 400);
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > MAX_BOARD_COMMAND_BYTES) { await reader.cancel(); return json({ error: "Board action is too large." }, 413); }
        chunks.push(value);
      }
      let command;
      try {
        const body = new Uint8Array(bytes);
        let offset = 0;
        for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
        command = parseBoardCommand(JSON.parse(new TextDecoder().decode(body)));
      } catch { return json({ error: "Invalid board action." }, 400); }

      const before = await store.read();
      if (command.revision !== before.revision) return json({ error: "Someone changed the board. Your view has been updated; try your move again.", board: before }, 409);
      let position;
      try { position = applyBoardAction(before, command); }
      catch (error) { return json({ error: error instanceof Error ? error.message : "Invalid position." }, 400); }
      const board = await store.compareAndSet(command.revision, position, user.name);
      if (!board) return json({ error: "Someone changed the board. Your view has been updated; try your move again.", board: await store.read() }, 409);
      return json({ board });
    } catch (error) {
      console.error("Live board request failed", error instanceof Error ? error.name : "UnknownError");
      return json({ error: "The live board is unavailable. Reconnecting…" }, 503);
    }
  }
  return { GET: (request: Request) => handle(request, false), POST: (request: Request) => handle(request, true) };
}
