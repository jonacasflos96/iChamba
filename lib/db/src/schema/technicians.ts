import { index, pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./auth";

export const techniciansTable = pgTable(
  "ichamba_technicians",
  {
    id: serial("id").primaryKey(),
    ownerId: text("owner_id").references(() => usersTable.id),
    firstName: text("first_name").notNull(),
    trade: text("trade").notNull(),
    zone: text("zone").notNull(),
    whatsappPhone: text("whatsapp_phone").notNull(),
    yearsExperience: integer("years_experience").notNull(),
    startingPriceMxn: integer("starting_price_mxn").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull().default("Pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ichamba_technicians_owner_id_idx").on(table.ownerId)],
);

export type TechnicianRecord = typeof techniciansTable.$inferSelect;
