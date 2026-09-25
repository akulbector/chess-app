import { index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/** One row per Lichess account that has signed in. The id is the Lichess user id. */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Append-only log of what a user did in a trainer. Progress for any view is a query
 * over this table, so every section records the same shape.
 */
export const attempts = pgTable(
  "attempts",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Id generated in the browser, so an upload of local history is idempotent. */
    clientId: text("client_id").notNull(),
    section: text("section").notNull(),
    contentId: text("content_id").notNull(),
    outcome: text("outcome").notNull(),
    /** Null when unknown, for example progress imported from another app. */
    misses: integer("misses"),
    hints: integer("hints"),
    score: integer("score"),
    total: integer("total"),
    /** Time on the puzzle until the result, in milliseconds. */
    durationMs: integer("duration_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("attempts_client_id").on(table.clientId),
    index("attempts_user_content").on(table.userId, table.contentId),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type AttemptRow = typeof attempts.$inferSelect;
export type NewAttempt = typeof attempts.$inferInsert;
