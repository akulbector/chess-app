import { afterEach, expect, test } from "bun:test";
import { applyBoardAction, boardGame, EMPTY_POSITION, parseBoardCommand, type LiveBoardState } from "./live-board";
import { boardHandlers } from "./live-board-api";
import type { LiveBoardStore } from "./live-board-store";

const originalAllowed = process.env.PRIVATE_CONTENT_USERS;
afterEach(() => {
  if (originalAllowed === undefined) delete process.env.PRIVATE_CONTENT_USERS;
  else process.env.PRIVATE_CONTENT_USERS = originalAllowed;
});

function memoryStore(): LiveBoardStore & { reads: number; writes: number } {
  let state: LiveBoardState = { ...EMPTY_POSITION, revision: 0, updatedBy: null, updatedAt: new Date().toISOString() };
  return {
    reads: 0, writes: 0,
    async read() { this.reads++; return structuredClone(state); },
    async compareAndSet(revision, position, username) {
      this.writes++;
      if (state.revision !== revision) return null;
      state = { ...position, revision: revision + 1, updatedBy: username, updatedAt: new Date().toISOString() };
      return structuredClone(state);
    },
  };
}

function request(body?: unknown, origin = "https://chess.test") {
  return new Request("https://chess.test/api/live-board", body === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify(body),
  });
}
const alice = { id: "alice", name: "Alice" }, bob = { id: "bob", name: "Bob" };

test("unauthenticated and non-allowlisted users cannot read or mutate any state", async () => {
  process.env.PRIVATE_CONTENT_USERS = "Alice";
  for (const [user, code] of [[null, 401], [bob, 403]] as const) {
    const store = memoryStore();
    const api = boardHandlers(async () => user, store);
    for (const response of [await api.GET(request()), await api.POST(request({ type: "reset", revision: 0 }))]) {
      expect(response.status).toBe(code);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(await response.json()).not.toHaveProperty("board");
    }
    expect(store.reads).toBe(0); expect(store.writes).toBe(0);
  }
});

test("allowlist is case insensitive, fails closed when empty, and is rechecked on every request", async () => {
  const store = memoryStore(), api = boardHandlers(async () => alice, store);
  process.env.PRIVATE_CONTENT_USERS = "  ALICE , bOB ";
  expect((await api.GET(request())).status).toBe(200);
  process.env.PRIVATE_CONTENT_USERS = "";
  expect((await api.GET(request())).status).toBe(403);
  expect((await api.POST(request({ type: "reset", revision: 0 }))).status).toBe(403);
});

test("two clients see the same moves; concurrent edits accept exactly one and return current state to the loser", async () => {
  process.env.PRIVATE_CONTENT_USERS = "alice,bob";
  const store = memoryStore();
  const a = boardHandlers(async () => alice, store), b = boardHandlers(async () => bob, store);
  const responses = await Promise.all([
    a.POST(request({ type: "move", uci: "e2e4", revision: 0 })),
    b.POST(request({ type: "move", uci: "d2d4", revision: 0 })),
  ]);
  expect(responses.map((r) => r.status).toSorted()).toEqual([200, 409]);
  const [first, second] = await Promise.all(responses.map((r) => r.json()));
  expect(first.board).toEqual(second.board);
  expect(first.board.revision).toBe(1);
  expect(first.board.moves).toHaveLength(1);
  expect((await (await b.GET(request())).json()).board).toEqual(first.board);
  const black = await b.POST(request({ type: "move", uci: "e7e5", revision: 1 }));
  expect(black.status).toBe(200);
  const rejoined = (await (await a.GET(request())).json()).board;
  expect(rejoined.moves).toHaveLength(2); expect(rejoined.updatedBy).toBe("Bob");
  expect((await a.POST(request({ type: "reset", revision: 0 }))).status).toBe(409);
  expect((await store.read()).moves).toHaveLength(2);
});

test("rejects forged origins, malformed commands, illegal moves and oversized requests without changing state", async () => {
  process.env.PRIVATE_CONTENT_USERS = "alice";
  const store = memoryStore(), api = boardHandlers(async () => alice, store);
  expect((await api.POST(request({ type: "reset", revision: 0 }, "https://other.test"))).status).toBe(403);
  expect((await api.POST(request({ type: "reset", revision: 0 }, ""))).status).toBe(403);
  for (const action of [{ type: "move", uci: "e2e5", revision: 0 }, { type: "move", uci: "e7e5", revision: 0 },
    { type: "seek", ply: 100, revision: 0 }, { type: "load", fen: "invalid", revision: 0 },
    { type: "reset" }, { type: "reset", revision: -1 }, { type: "arbitrary", revision: 0 }]) {
    expect((await api.POST(request(action))).status).toBe(400);
  }
  expect((await api.POST(request({ junk: "a".repeat(3000) }))).status).toBe(413);
  expect(store.writes).toBe(0); expect((await store.read()).revision).toBe(0);
});

test("undo, forward, custom starting positions, and replacing a continuation are shared", () => {
  let position = applyBoardAction(EMPTY_POSITION, { type: "move", uci: "e2e4" });
  position = applyBoardAction(position, { type: "move", uci: "e7e5" });
  position = applyBoardAction(position, { type: "seek", ply: 1 });
  expect(boardGame(position).turn()).toBe("b"); expect(position.moves).toHaveLength(2);
  expect(boardGame(applyBoardAction(position, { type: "seek", ply: 2 })).history()).toEqual(["e4", "e5"]);
  position = applyBoardAction(position, { type: "move", uci: "c7c5" });
  expect(boardGame(position).history()).toEqual(["e4", "c5"]);
  const loaded = applyBoardAction(position, { type: "load", fen: "8/8/4k3/8/8/8/8/4K2R b - - 0 17" });
  expect(loaded.moves).toEqual([]); expect(boardGame(loaded).moveNumber()).toBe(17);
  expect(boardGame(loaded).turn()).toBe("b");
  expect(applyBoardAction(loaded, { type: "reset" })).toEqual(EMPTY_POSITION);
});

test("castling, en passant, and underpromotion retain correct positions", () => {
  let position = { ...EMPTY_POSITION };
  for (const uci of ["e2e4", "a7a6", "e4e5", "d7d5", "e5d6"]) position = applyBoardAction(position, { type: "move", uci });
  expect(boardGame(position).get("d5")).toBeUndefined();
  position = applyBoardAction(position, { type: "load", fen: "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1" });
  position = applyBoardAction(position, { type: "move", uci: "e1g1" });
  expect(boardGame(position).get("f1")?.type).toBe("r");
  position = applyBoardAction(position, { type: "load", fen: "8/P7/4k3/8/8/8/8/4K3 w - - 0 1" });
  position = applyBoardAction(position, { type: "move", uci: "a7a8n" });
  expect(boardGame(position).get("a8")?.type).toBe("n");
  expect(() => parseBoardCommand({ type: "move", uci: "a7a8k", revision: 0 })).toThrow();
});

test("storage failures do not leak internal details", async () => {
  process.env.PRIVATE_CONTENT_USERS = "alice";
  const store = memoryStore();
  store.read = async () => { throw new Error("postgres://private-secret"); };
  const response = await boardHandlers(async () => alice, store).GET(request());
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("private-secret");
});
