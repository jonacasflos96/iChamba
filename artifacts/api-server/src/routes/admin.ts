import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, quoteRequestsTable, techniciansTable } from "@workspace/db";
import {
  ListAdminQuoteRequestsResponse,
  ListAdminTechniciansResponse,
  UpdateQuoteRequestStatusBody,
  UpdateQuoteRequestStatusParams,
  UpdateQuoteRequestStatusResponse,
  UpdateTechnicianStatusBody,
  UpdateTechnicianStatusParams,
  UpdateTechnicianStatusResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const quoteRequestFields = {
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
};

router.get("/admin/technicians", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: techniciansTable.id,
      firstName: techniciansTable.firstName,
      trade: techniciansTable.trade,
      zone: techniciansTable.zone,
      whatsappPhone: techniciansTable.whatsappPhone,
      yearsExperience: techniciansTable.yearsExperience,
      startingPriceMxn: techniciansTable.startingPriceMxn,
      description: techniciansTable.description,
      status: techniciansTable.status,
      createdAt: techniciansTable.createdAt,
    })
    .from(techniciansTable)
    .orderBy(desc(techniciansTable.createdAt), desc(techniciansTable.id));

  res.json(ListAdminTechniciansResponse.parse(rows));
});

router.patch("/admin/technicians/:id/status", async (req, res): Promise<void> => {
  const params = UpdateTechnicianStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid technician." });
    return;
  }

  const body = UpdateTechnicianStatusBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Choose a valid technician status." });
    return;
  }

  const [updated] = await db
    .update(techniciansTable)
    .set({ status: body.data.status })
    .where(eq(techniciansTable.id, params.data.id))
    .returning({
      id: techniciansTable.id,
      firstName: techniciansTable.firstName,
      trade: techniciansTable.trade,
      zone: techniciansTable.zone,
      whatsappPhone: techniciansTable.whatsappPhone,
      yearsExperience: techniciansTable.yearsExperience,
      startingPriceMxn: techniciansTable.startingPriceMxn,
      description: techniciansTable.description,
      status: techniciansTable.status,
      createdAt: techniciansTable.createdAt,
    });

  if (!updated) {
    res.status(404).json({ error: "Technician not found." });
    return;
  }

  res.json(UpdateTechnicianStatusResponse.parse(updated));
});

router.get("/admin/quote-requests", async (_req, res): Promise<void> => {
  const rows = await db
    .select(quoteRequestFields)
    .from(quoteRequestsTable)
    .innerJoin(techniciansTable, eq(quoteRequestsTable.technicianId, techniciansTable.id))
    .orderBy(desc(quoteRequestsTable.createdAt), desc(quoteRequestsTable.id));

  res.json(ListAdminQuoteRequestsResponse.parse(rows));
});

router.patch("/admin/quote-requests/:id/status", async (req, res): Promise<void> => {
  const params = UpdateQuoteRequestStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid quote request." });
    return;
  }

  const body = UpdateQuoteRequestStatusBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Choose a valid quote request status." });
    return;
  }

  const [updated] = await db
    .update(quoteRequestsTable)
    .set({ status: body.data.status })
    .where(eq(quoteRequestsTable.id, params.data.id))
    .returning({ id: quoteRequestsTable.id });

  if (!updated) {
    res.status(404).json({ error: "Quote request not found." });
    return;
  }

  const [joined] = await db
    .select(quoteRequestFields)
    .from(quoteRequestsTable)
    .innerJoin(techniciansTable, eq(quoteRequestsTable.technicianId, techniciansTable.id))
    .where(eq(quoteRequestsTable.id, updated.id))
    .limit(1);

  res.json(UpdateQuoteRequestStatusResponse.parse(joined));
});

export default router;
