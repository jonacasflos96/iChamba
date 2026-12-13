import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { db, quoteRequestsTable, techniciansTable } from "@workspace/db";
import {
  CreateQuoteRequestBody,
  CreateQuoteRequestParams,
  CreateQuoteRequestResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/technicians/:id/quote-requests", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to request a quote." });
    return;
  }
  const params = CreateQuoteRequestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid technician." });
    return;
  }

  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    res.status(400).json({ error: "Please check the quote request details." });
    return;
  }

  const normalizedBody = {
    ...body,
    clientFirstName:
      typeof body.clientFirstName === "string"
        ? body.clientFirstName.trim()
        : body.clientFirstName,
    zone: typeof body.zone === "string" ? body.zone.trim() : body.zone,
    repairDescription:
      typeof body.repairDescription === "string"
        ? body.repairDescription.trim()
        : body.repairDescription,
  };
  const parsed = CreateQuoteRequestBody.safeParse(normalizedBody);
  if (!parsed.success) {
    res.status(400).json({ error: "Please check the quote request details." });
    return;
  }

  const [technician] = await db
    .select({ id: techniciansTable.id, status: techniciansTable.status })
    .from(techniciansTable)
    .where(eq(techniciansTable.id, params.data.id))
    .limit(1);

  if (!technician || technician.status !== "Verified") {
    res.status(404).json({ error: "This technician is not available for quote requests." });
    return;
  }

  const ratingToken = randomBytes(32).toString("base64url");
  const ratingTokenHash = createHash("sha256").update(ratingToken).digest("hex");
  const [created] = await db
    .insert(quoteRequestsTable)
    .values({
      technicianId: technician.id,
      clientId: req.user.id,
      ...parsed.data,
      preferredDate: parsed.data.preferredDate.toISOString().slice(0, 10),
      ratingTokenHash,
    })
    .returning();

  res.status(201).json(CreateQuoteRequestResponse.parse({ ...created, ratingToken }));
});

export default router;
