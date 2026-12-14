import { createHash } from "node:crypto";
import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, quoteRequestsTable, ratingsTable, techniciansTable } from "@workspace/db";
import {
  GetRatingDetailsQueryParams,
  GetRatingDetailsResponse,
  SubmitRatingBody,
  SubmitRatingQueryParams,
  SubmitRatingResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

router.get("/ratings", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to access this rating." });
    return;
  }
  if (req.user.role !== "client" && req.user.role !== "technician") {
    res.status(403).json({ error: "Choose an account type to view a rating." });
    return;
  }
  const query = GetRatingDetailsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: "This private rating link is invalid." });
    return;
  }

  const [row] = await db
    .select({
      requestStatus: quoteRequestsTable.status,
      isDemo: quoteRequestsTable.isDemo,
    clientId: quoteRequestsTable.clientId,
      technicianFirstName: techniciansTable.firstName,
      technicianTrade: techniciansTable.trade,
      technicianOwnerId: techniciansTable.ownerId,
      preferredDate: quoteRequestsTable.preferredDate,
      stars: ratingsTable.stars,
      comment: ratingsTable.comment,
      ratingCreatedAt: ratingsTable.createdAt,
    })
    .from(quoteRequestsTable)
    .innerJoin(techniciansTable, eq(quoteRequestsTable.technicianId, techniciansTable.id))
    .leftJoin(ratingsTable, eq(quoteRequestsTable.id, ratingsTable.quoteRequestId))
    .where(eq(quoteRequestsTable.ratingTokenHash, hashToken(query.data.token)))
    .limit(1);

  if (!row) {
    res.status(404).json({ error: "This private rating link could not be found." });
    return;
  }
  if (row.clientId !== req.user.id) {
    res.status(403).json({ error: "This private rating belongs to a different account." });
    return;
  }
  if (row.technicianOwnerId === req.user.id) {
    res.status(403).json({ error: "Technicians cannot rate their own work." });
    return;
  }

  res.json(GetRatingDetailsResponse.parse({
    requestStatus: row.requestStatus,
    technicianFirstName: row.technicianFirstName,
    technicianTrade: row.technicianTrade,
    preferredDate: row.preferredDate,
    rating: row.ratingCreatedAt
      ? { stars: row.stars, comment: row.comment, isDemo: row.isDemo, createdAt: row.ratingCreatedAt }
      : null,
  }));
});

router.post("/ratings", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to submit a rating." });
    return;
  }
  if (req.user.role !== "client" && req.user.role !== "technician") {
    res.status(403).json({ error: "Choose an account type to submit a rating." });
    return;
  }
  const query = SubmitRatingQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: "This private rating link is invalid." });
    return;
  }

  const rawBody = req.body;
  const parsedBody = SubmitRatingBody.safeParse({
    ...rawBody,
    comment: typeof rawBody?.comment === "string" ? rawBody.comment.trim() : rawBody?.comment,
  });
  if (!parsedBody.success) {
    const field = parsedBody.error.issues[0]?.path[0];
    const message = field === "stars"
      ? "Choose a rating from 1 to 5 stars."
      : field === "comment"
        ? "Add a comment from 1 to 200 characters."
        : "Choose a rating from 1 to 5 stars and add a comment from 1 to 200 characters.";
    res.status(400).json({ error: message });
    return;
  }

  const [request] = await db
    .select({
      id: quoteRequestsTable.id,
      technicianId: quoteRequestsTable.technicianId,
      status: quoteRequestsTable.status,
      isDemo: quoteRequestsTable.isDemo,
    clientId: quoteRequestsTable.clientId,
      technicianOwnerId: techniciansTable.ownerId,
    })
    .from(quoteRequestsTable)
    .innerJoin(techniciansTable, eq(quoteRequestsTable.technicianId, techniciansTable.id))
    .where(eq(quoteRequestsTable.ratingTokenHash, hashToken(query.data.token)))
    .limit(1);

  if (!request) {
    res.status(404).json({ error: "This private rating link could not be found." });
    return;
  }
  if (request.clientId !== req.user.id) {
    res.status(403).json({ error: "This private rating belongs to a different account." });
    return;
  }
  if (request.technicianOwnerId === req.user.id) {
    res.status(403).json({ error: "Technicians cannot rate their own work." });
    return;
  }

  if (request.status !== "Completed") {
    res.status(409).json({ error: "This job must be marked Completed before it can be rated." });
    return;
  }

  const [rating] = await db
    .insert(ratingsTable)
    .values({
      quoteRequestId: request.id,
      technicianId: request.technicianId,
      stars: parsedBody.data.stars,
      comment: parsedBody.data.comment,
      isDemo: request.isDemo,
    })
    .onConflictDoNothing({ target: ratingsTable.quoteRequestId })
    .returning({
      stars: ratingsTable.stars,
      comment: ratingsTable.comment,
      isDemo: ratingsTable.isDemo,
      createdAt: ratingsTable.createdAt,
    });

  if (!rating) {
    res.status(409).json({ error: "This completed job already has a rating." });
    return;
  }

  res.status(201).json(SubmitRatingResponse.parse(rating));
});

export default router;
