import { date, index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { techniciansTable } from "./technicians";
import { usersTable } from "./auth";

export const quoteRequestsTable = pgTable(
  "ichamba_quote_requests",
  {
    id: serial("id").primaryKey(),
    technicianId: integer("technician_id")
      .notNull()
      .references(() => techniciansTable.id),
    clientId: text("client_id").references(() => usersTable.id),
    clientFirstName: text("client_first_name").notNull(),
    zone: text("zone").notNull(),
    repairDescription: text("repair_description").notNull(),
    preferredDate: date("preferred_date", { mode: "string" }).notNull(),
    status: text("status").notNull().default("New"),
    ratingTokenHash: text("rating_token_hash").unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ichamba_quote_requests_created_at_idx").on(table.createdAt),
    index("ichamba_quote_requests_technician_id_idx").on(table.technicianId),
    index("ichamba_quote_requests_client_id_idx").on(table.clientId),
  ],
);

export type QuoteRequestRecord = typeof quoteRequestsTable.$inferSelect;
