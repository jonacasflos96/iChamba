import { boolean, check, index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const platformTestimonialsTable = pgTable(
  "ichamba_platform_testimonials",
  {
    id: serial("id").primaryKey(),
    authorName: text("author_name").notNull(),
    neighborhood: text("neighborhood").notNull(),
    avatarUrl: text("avatar_url"),
    stars: integer("stars").notNull(),
    quote: text("quote").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    demoKey: text("demo_key").unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("ichamba_platform_testimonials_stars_range", sql`${table.stars} between 1 and 5`),
    index("ichamba_platform_testimonials_demo_idx").on(table.isDemo),
  ],
);

export type PlatformTestimonialRecord = typeof platformTestimonialsTable.$inferSelect;
