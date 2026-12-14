import { boolean, integer, pgTable, timestamp } from "drizzle-orm/pg-core";

export const demoSeedControlTable = pgTable("ichamba_demo_seed_control", {
  id: integer("id").primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DemoSeedControlRecord = typeof demoSeedControlTable.$inferSelect;
