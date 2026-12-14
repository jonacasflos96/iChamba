import { Router, type IRouter } from "express";
import { isNull, and, avg, count, desc, eq, sql } from "drizzle-orm";
import {
  db,
  demoClientsTable,
  demoSeedControlTable,
  platformTestimonialsTable,
  quoteRequestsTable,
  ratingsTable,
  techniciansTable,
} from "@workspace/db";
import {
  DeleteDemoDataResponse,
  GetAdminSummaryResponse,
  ListAdminQuoteRequestsResponse,
  ListAdminTechniciansResponse,
  UpdateQuoteRequestStatusBody,
  UpdateQuoteRequestStatusParams,
  UpdateQuoteRequestStatusResponse,
  UpdateTechnicianStatusBody,
  UpdateTechnicianStatusParams,
  UpdateTechnicianStatusResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/authMiddleware";

const router: IRouter = Router();
router.use("/admin", requireAdmin);

const quoteRequestFields = {
  id: quoteRequestsTable.id,
  technicianId: quoteRequestsTable.technicianId,
  clientFirstName: quoteRequestsTable.clientFirstName,
  zone: quoteRequestsTable.zone,
  repairDescription: quoteRequestsTable.repairDescription,
  preferredDate: quoteRequestsTable.preferredDate,
  status: quoteRequestsTable.status,
  isDemo: quoteRequestsTable.isDemo,
  createdAt: quoteRequestsTable.createdAt,
  technicianFirstName: techniciansTable.firstName,
  technicianTrade: techniciansTable.trade,
};

router.get("/admin/summary", async (_req, res): Promise<void> => {
  const [technicianRows, requestRows, ratingRows, tradeRows] = await Promise.all([
    db.select({ status: techniciansTable.status, count: count() }).from(techniciansTable)
      .groupBy(techniciansTable.status),
    db.select({ status: quoteRequestsTable.status, count: count() }).from(quoteRequestsTable)
      .groupBy(quoteRequestsTable.status),
    db.select({ averageRating: avg(ratingsTable.stars) }).from(ratingsTable),
    db.select({ trade: techniciansTable.trade, count: count() })
      .from(techniciansTable)
      .where(eq(techniciansTable.status, "Verified"))
      .groupBy(techniciansTable.trade),
  ]);

  const technicianCounts = new Map(technicianRows.map((row) => [row.status, Number(row.count)]));
  const requestCounts = new Map(requestRows.map((row) => [row.status, Number(row.count)]));
  const verifiedTradeCounts = new Map(tradeRows.map((row) => [row.trade, Number(row.count)]));
  const average = ratingRows[0]?.averageRating;

  res.json(GetAdminSummaryResponse.parse({
    techniciansByStatus: ["Pending", "Verified", "Suspended"].map((status) => ({
      status,
      count: technicianCounts.get(status) ?? 0,
    })),
    requestsByStatus: ["New", "Quoted", "Accepted", "Declined", "Completed"].map((status) => ({
      status,
      count: requestCounts.get(status) ?? 0,
    })),
    averageRating: average == null ? null : Math.round(Number(average) * 10) / 10,
    verifiedTechniciansByTrade: [
      "Gardening",
      "Cleaning",
      "Plumbing",
      "Painting",
      "Carpentry",
      "Remodeling",
      "A/C & Climate",
      "Electrical",
      "Repairs",
      "Masonry",
    ].map((trade) => ({
      trade,
      count: trade === "Repairs"
        ? (verifiedTradeCounts.get("Repairs") ?? 0) + (verifiedTradeCounts.get("General repairs") ?? 0)
        : verifiedTradeCounts.get(trade) ?? 0,
    })),
  }));
});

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
      identityVerified: techniciansTable.identityVerified,
      portraitUrl: techniciansTable.portraitUrl,
      serviceTags: techniciansTable.serviceTags,
      availability: techniciansTable.availability,
      responseTime: techniciansTable.responseTime,
      isDemo: techniciansTable.isDemo,
      demoCompletedJobs: techniciansTable.demoCompletedJobs,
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
      identityVerified: techniciansTable.identityVerified,
      portraitUrl: techniciansTable.portraitUrl,
      serviceTags: techniciansTable.serviceTags,
      availability: techniciansTable.availability,
      responseTime: techniciansTable.responseTime,
      isDemo: techniciansTable.isDemo,
      demoCompletedJobs: techniciansTable.demoCompletedJobs,
      createdAt: techniciansTable.createdAt,
    });

  if (!updated) {
    res.status(404).json({ error: "Technician not found." });
    return;
  }

  res.json(UpdateTechnicianStatusResponse.parse(updated));
});

router.delete("/admin/demo-data", async (_req, res): Promise<void> => {
  const deleted = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(584193721)`);
    const ratings = await tx.delete(ratingsTable)
      .where(eq(ratingsTable.isDemo, true))
      .returning({ id: ratingsTable.id });
    const requests = await tx.delete(quoteRequestsTable)
      .where(eq(quoteRequestsTable.isDemo, true))
      .returning({ id: quoteRequestsTable.id });
    const technicians = await tx.delete(techniciansTable)
      .where(eq(techniciansTable.isDemo, true))
      .returning({ id: techniciansTable.id });
    const clients = await tx.delete(demoClientsTable)
      .where(eq(demoClientsTable.isDemo, true))
      .returning({ id: demoClientsTable.id });
    const testimonials = await tx.delete(platformTestimonialsTable)
      .where(eq(platformTestimonialsTable.isDemo, true))
      .returning({ id: platformTestimonialsTable.id });

    await tx.insert(demoSeedControlTable)
      .values({ id: 1, enabled: false, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: demoSeedControlTable.id,
        set: { enabled: false, updatedAt: new Date() },
      });

    return {
      techniciansDeleted: technicians.length,
      requestsDeleted: requests.length,
      ratingsDeleted: ratings.length,
      clientsDeleted: clients.length,
      testimonialsDeleted: testimonials.length,
    };
  });

  res.json(DeleteDemoDataResponse.parse(deleted));
});

router.get("/admin/quote-requests", async (_req, res): Promise<void> => {
  const rows = await db
    .select(quoteRequestFields)
    .from(quoteRequestsTable)
    .innerJoin(techniciansTable, eq(quoteRequestsTable.technicianId, techniciansTable.id))
    .where(and(eq(quoteRequestsTable.isDemo, true),isNull(quoteRequestsTable.clientId)))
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
    .where(and(eq(quoteRequestsTable.id, params.data.id), eq(quoteRequestsTable.isDemo, true), isNull(quoteRequestsTable.clientId)))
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
