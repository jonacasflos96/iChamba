import { Router, type IRouter } from "express";
import { desc, eq, sql } from "drizzle-orm";
import { db, quoteRequestsTable, ratingsTable, techniciansTable } from "@workspace/db";
import { ListMyQuoteRequestsResponse, RateMyCompletedRequestBody, RateMyCompletedRequestParams, RateMyCompletedRequestResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/my/quote-requests", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to view your requests." });
    return;
  }
  if (req.user.role !== "client" && req.user.role !== "technician") {
    res.status(403).json({ error: "Choose an account type to view your quote requests." });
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
      isDemo: quoteRequestsTable.isDemo,
      hasRating: sql<boolean>`${ratingsTable.id} is not null`,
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
    .leftJoin(ratingsTable, eq(quoteRequestsTable.id, ratingsTable.quoteRequestId))
    .where(eq(quoteRequestsTable.clientId, req.user.id))
    .orderBy(desc(quoteRequestsTable.createdAt), desc(quoteRequestsTable.id));

  res.json(ListMyQuoteRequestsResponse.parse(rows));
});

router.post("/my/quote-requests/:id/rating", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to rate a completed job." });
    return;
  }
  if (req.user.role !== "client" && req.user.role !== "technician") {
    res.status(403).json({ error: "Choose an account type to rate completed jobs." });
    return;
  }

  const params = RateMyCompletedRequestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "This quote request is invalid." });
    return;
  }
  const rawBody = req.body;
  const body = RateMyCompletedRequestBody.safeParse({
    ...rawBody,
    comment: typeof rawBody?.comment === "string" ? rawBody.comment.trim() : rawBody?.comment,
  });
  if (!body.success) {
    const field = body.error.issues[0]?.path[0];
    res.status(400).json({
      error: field === "stars"
        ? "Choose a rating from 1 to 5 stars."
        : "Add a comment from 1 to 200 characters.",
    });
    return;
  }

  const [request] = await db.select({
    id: quoteRequestsTable.id,
    technicianId: quoteRequestsTable.technicianId,
    status: quoteRequestsTable.status,
    clientId: quoteRequestsTable.clientId,
    technicianOwnerId: techniciansTable.ownerId,
  }).from(quoteRequestsTable)
    .innerJoin(techniciansTable, eq(quoteRequestsTable.technicianId, techniciansTable.id))
    .where(eq(quoteRequestsTable.id, params.data.id))
    .limit(1);

  if (!request) {
    res.status(404).json({ error: "Quote request not found." });
    return;
  }
  if (request.clientId !== req.user.id || request.technicianOwnerId === req.user.id) {
    res.status(403).json({ error: "This request cannot be rated from your account." });
    return;
  }
  if (request.status !== "Completed") {
    res.status(409).json({ error: "This job must be marked Completed before it can be rated." });
    return;
  }

  const [rating] = await db.insert(ratingsTable).values({
    quoteRequestId: request.id,
    technicianId: request.technicianId,
    stars: body.data.stars,
    comment: body.data.comment,
    isDemo: false,
  }).onConflictDoNothing({ target: ratingsTable.quoteRequestId }).returning({
    stars: ratingsTable.stars,
    comment: ratingsTable.comment,
    isDemo: ratingsTable.isDemo,
    createdAt: ratingsTable.createdAt,
  });

  if (!rating) {
    res.status(409).json({ error: "This completed job already has a rating." });
    return;
  }
  res.status(201).json(RateMyCompletedRequestResponse.parse(rating));
});

export default router;
