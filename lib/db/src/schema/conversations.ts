import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { usersTable } from "./auth";
import { techniciansTable } from "./technicians";

// Booking threads use the request itself. Only standalone profile chats need a separate row.
export const conversationsTable = pgTable(
  "ichamba_conversations",
  {
    id: serial("id").primaryKey(),
    clientId: text("client_id")
      .notNull()
      .references(() => usersTable.id),
    technicianId: integer("technician_id")
      .notNull()
      .references(() => techniciansTable.id, { onDelete: "cascade" }),
    clientName: text("client_name").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique().on(t.clientId, t.technicianId)],
);
