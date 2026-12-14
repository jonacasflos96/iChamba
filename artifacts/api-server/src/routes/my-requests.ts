import { Router, type IRouter } from "express";
import { isNull, and, desc, eq, sql } from "drizzle-orm";
import { db, quoteRequestsTable, ratingsTable, techniciansTable } from "@workspace/db";
import { AcceptProposalParams, AcceptProposalBody, AcceptProposalResponse, ListMyQuoteRequestsResponse, RateMyCompletedRequestBody, RateMyCompletedRequestParams, RateMyCompletedRequestResponse } from "@workspace/api-zod";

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
      preferredTime: quoteRequestsTable.preferredTime,
      service: quoteRequestsTable.service,
      priceCents: quoteRequestsTable.priceCents,
      proposedDate: quoteRequestsTable.proposedDate,
      proposedTime: quoteRequestsTable.proposedTime,
      status: quoteRequestsTable.status,
      isDemo: quoteRequestsTable.isDemo,
      hasRating: sql<boolean>`${ratingsTable.id} is not null`,
      createdAt: quoteRequestsTable.createdAt,
      technicianFirstName: techniciansTable.firstName,
      technicianTrade: techniciansTable.trade,
      technicianWhatsappPhone: sql<string | null>`case
        when ${quoteRequestsTable.status} = 'Accepted' and not ${techniciansTable.isDemo} then ${techniciansTable.whatsappPhone}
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
    isDemo: quoteRequestsTable.isDemo,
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
    isDemo: request.isDemo,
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

router.post('/my/quote-requests/:id/accept', async (req,res): Promise<void> => {
  if (!req.isAuthenticated()) { res.sendStatus(401); return; }
  const params = AcceptProposalParams.safeParse(req.params);
  const body = AcceptProposalBody.safeParse(req.body);
  if (!params.success || !body.success) { res.sendStatus(400); return; }
  // Only accept the exact terms shown, never a newer proposal from another session.
  const [updated] = await db.update(quoteRequestsTable).set({ status:'Accepted' }).where(and(
    eq(quoteRequestsTable.id,params.data.id), eq(quoteRequestsTable.clientId,req.user.id),
    eq(quoteRequestsTable.status,'Quoted'),
    body.data.priceCents == null ? isNull(quoteRequestsTable.priceCents) : eq(quoteRequestsTable.priceCents,body.data.priceCents),eq(quoteRequestsTable.proposedDate,body.data.proposedDate),
    body.data.proposedTime == null ? isNull(quoteRequestsTable.proposedTime) : eq(quoteRequestsTable.proposedTime,body.data.proposedTime)
  )).returning({id:quoteRequestsTable.id});
  if (!updated) { res.status(409).json({error:'Proposal unavailable. Refresh your requests.'}); return; }
  res.json(AcceptProposalResponse.parse({success:true}));
});

export default router;
