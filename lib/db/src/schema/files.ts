import { customType, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

// Uploaded files (profile photos). Replaces Replit App Storage so the app
// only needs one free Postgres database.
export const storedFilesTable = pgTable("stored_files", {
  key: text("key").primaryKey(),
  ownerKey: text("owner_key").notNull(),
  contentType: text("content_type").notNull(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type StoredFile = typeof storedFilesTable.$inferSelect;
