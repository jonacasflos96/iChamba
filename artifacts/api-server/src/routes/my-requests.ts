import { Router, type IRouter } from "express";
import { desc, eq, sql } from "drizzle-orm";
import { db, quoteRequestsTable, techniciansTable } from "@workspace/db";
import { ListMyQuoteRequestsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/my/quote-requests", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to view your requests." });
    return;
  }

  const rows = await db
    .select({
      id: quoteRequestsTable.id,
      technicianId: quoteRequestsTable.technicianId,
      clientFirstName: quoteRequestsTable.clientFirstName,
      zone: quoteRequestsTable.zone,
      repairDescription: quoteRequestsTable.repairDescription,
      preferredDate: quoteRequestsTable.preferredDate,
      status: quoteRequestsTable.status,
      createdAt: quoteRequestsTable.createdAt,
      technicianFirstName: techniciansTable.firstName,
      technicianTrade: techniciansTable.trade,
      technicianWhatsappPhone: sql<string | null>`case
        when ${quoteRequestsTable.status} = 'Accepted' then ${techniciansTable.whatsappPhone}
        else null
      end`,
    })
    .from(quoteRequestsTable)
    .innerJoin(techniciansTable, eq(quoteRequestsTable.technicianId, techniciansTable.id))
    .where(eq(quoteRequestsTable.clientId, req.user.id))
    .orderBy(desc(quoteRequestsTable.createdAt), desc(quoteRequestsTable.id));

  res.json(ListMyQuoteRequestsResponse.parse(rows));
});

export default router;
