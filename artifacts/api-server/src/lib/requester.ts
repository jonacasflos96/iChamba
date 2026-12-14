import { and, eq } from "drizzle-orm";
import { db, techniciansTable, usersTable } from "@workspace/db";

export async function requesterName(
  id: string,
  role: string | null | undefined,
) {
  const [account] = await db
    .select({
      role: usersTable.role,
      firstName: usersTable.firstName,
      technicianName: techniciansTable.firstName,
    })
    .from(usersTable)
    .leftJoin(
      techniciansTable,
      and(
        eq(techniciansTable.ownerId, usersTable.id),
        eq(techniciansTable.isDemo, false),
      ),
    )
    .where(eq(usersTable.id, id))
    .limit(1);
  if (!account || account.role !== role) return null;
  return role === "client"
    ? account.firstName?.trim()
    : role === "technician"
      ? account.technicianName?.trim()
      : null;
}
