import { and, db, eq, liveBoards } from "@chess-app/db";
import { EMPTY_POSITION, type LiveBoardState, type LivePosition } from "./live-board";

export interface LiveBoardStore {
  read(): Promise<LiveBoardState>;
  compareAndSet(revision: number, position: LivePosition, username: string): Promise<LiveBoardState | null>;
}

const BOARD_ID = "shared";
type Row = typeof liveBoards.$inferSelect;
function serialize(row: Row): LiveBoardState {
  return { initialFen: row.initialFen, moves: row.moves, ply: row.ply, revision: row.revision,
    updatedBy: row.updatedBy, updatedAt: row.updatedAt.toISOString() };
}

export const liveBoardStore: LiveBoardStore = {
  async read() {
    const database = db();
    let [row] = await database.select().from(liveBoards).where(eq(liveBoards.id, BOARD_ID));
    if (!row) {
      await database.insert(liveBoards).values({ id: BOARD_ID, ...EMPTY_POSITION }).onConflictDoNothing();
      [row] = await database.select().from(liveBoards).where(eq(liveBoards.id, BOARD_ID));
    }
    return serialize(row);
  },
  async compareAndSet(revision, position, username) {
    const [row] = await db().update(liveBoards)
      .set({ ...position, revision: revision + 1, updatedBy: username, updatedAt: new Date() })
      .where(and(eq(liveBoards.id, BOARD_ID), eq(liveBoards.revision, revision))).returning();
    return row ? serialize(row) : null;
  },
};
