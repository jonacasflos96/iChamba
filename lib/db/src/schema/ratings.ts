import { boolean, check, index, integer, pgTable, serial, text, timestamp, unique } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { quoteRequestsTable } from "./quote-requests";
import { techniciansTable } from "./technicians";

export const ratingsTable = pgTable(
  "ichamba_ratings",
  {
    id: serial("id").primaryKey(),
    quoteRequestId: integer("quote_request_id")
      .notNull()
      .references(() => quoteRequestsTable.id),
    technicianId: integer("technician_id")
      .notNull()
      .references(() => techniciansTable.id),
    stars: integer("stars").notNull(),
    comment: text("comment").notNull(),
    serviceHired: text("service_hired"),
    isDemo: boolean("is_demo").notNull().default(false),
    demoKey: text("demo_key").unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("ichamba_ratings_quote_request_unique").on(table.quoteRequestId),
    check("ichamba_ratings_stars_range", sql`${table.stars} between 1 and 5`),
    index("ichamba_ratings_technician_id_idx").on(table.technicianId),
    index("ichamba_ratings_created_at_idx").on(table.createdAt),
  ],
);

export type RatingRecord = typeof ratingsTable.$inferSelect;
