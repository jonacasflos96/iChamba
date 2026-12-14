import { boolean, index, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const demoClientsTable = pgTable(
  "ichamba_demo_clients",
  {
    id: serial("id").primaryKey(),
    demoKey: text("demo_key").notNull().unique(),
    firstName: text("first_name").notNull(),
    zone: text("zone").notNull(),
    avatarUrl: text("avatar_url"),
    isDemo: boolean("is_demo").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ichamba_demo_clients_demo_idx").on(table.isDemo)],
);

export type DemoClientRecord = typeof demoClientsTable.$inferSelect;
