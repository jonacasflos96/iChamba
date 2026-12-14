import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { conversationsTable } from "./conversations";
import { quoteRequestsTable } from "./quote-requests";
import { usersTable } from "./auth";

export const messagesTable = pgTable(
  "ichamba_messages",
  {
    id: serial("id").primaryKey(),
    bookingId: integer("booking_id").references(() => quoteRequestsTable.id, {
      onDelete: "cascade",
    }),
    conversationId: integer("conversation_id").references(
      () => conversationsTable.id,
      { onDelete: "cascade" },
    ),
    senderId: text("sender_id")
      .notNull()
      .references(() => usersTable.id),
    text: text("body").notNull(),
    read: boolean("is_read").notNull().default(false),
    demoReply: boolean("demo_reply").notNull().default(false),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "message_one_thread",
      sql`num_nonnulls(${t.bookingId},${t.conversationId}) = 1`,
    ),
    index().on(t.bookingId, t.id),
    index().on(t.conversationId, t.id),
  ],
);
