import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { db, quoteRequestsTable, techniciansTable, usersTable } from "@workspace/db";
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
  const [account] = await db.select({
    role: usersTable.role,
    firstName: usersTable.firstName,
    profileId: techniciansTable.id,
  }).from(usersTable)
    .leftJoin(techniciansTable, and(
      eq(techniciansTable.ownerId, usersTable.id),
      eq(techniciansTable.isDemo, false),
    ))
    .where(eq(usersTable.id, req.user.id)).limit(1);
  if (!account || account.role !== req.user.role ||
      !(account.role === "client" ? account.firstName?.trim() :
        account.role === "technician" && account.profileId != null)) {
    res.status(403).json({ error: "Complete your profile before requesting a job." });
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
    const field = parsed.error.issues[0]?.path[0];
    const messages: Record<string, string> = {
      clientFirstName: "Enter a first name between 2 and 80 characters.",
      zone: "Enter an area between 3 and 120 characters.",
      repairDescription: "Describe what needs fixing in 1 to 280 characters.",
      preferredDate: "Choose a valid preferred date.",
    };
    res.status(400).json({ error: messages[String(field)] ?? "Please check each quote request field and try again." });
    return;
  }

  const [technician] = await db
    .select({
      id: techniciansTable.id,
      status: techniciansTable.status,
      isDemo: techniciansTable.isDemo,
      ownerId: techniciansTable.ownerId,
    })
    .from(techniciansTable)
    .where(eq(techniciansTable.id, params.data.id))
    .limit(1);

  if (!technician || technician.status !== "Verified") {
    res.status(404).json({ error: "This technician is not available for quote requests." });
    return;
  }
  if (technician.isDemo) {
    res.status(409).json({ error: "Demo profiles do not accept quote requests." });
    return;
  }
  if (technician.ownerId === req.user.id) {
    res.status(403).json({ error: "You cannot request a quote from your own profile." });
    return;
  }

  const ratingToken = randomBytes(32).toString("base64url");
  const ratingTokenHash = createHash("sha256").update(ratingToken).digest("hex");
  const [created] = await db
    .insert(quoteRequestsTable)
    .values({
      ...parsed.data,
      technicianId: technician.id,
      clientId: req.user.id,
      preferredDate: parsed.data.preferredDate.toISOString().slice(0, 10),
      ratingTokenHash,
    })
    .returning();

  res.status(201).json(CreateQuoteRequestResponse.parse({ ...created, ratingToken }));
});

export default router;
