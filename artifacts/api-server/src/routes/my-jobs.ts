import { and, desc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  quoteRequestsTable,
  techniciansTable,
} from "@workspace/db";
import {
  ListMyJobsResponse,
  UpdateMyJobStatusBody,
  UpdateMyJobStatusParams,
  UpdateMyJobStatusResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
const statusOrder = ["New", "Quoted", "Accepted", "Completed"];

router.get("/my/jobs", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to view your jobs." });
    return;
  }
  if (req.user.role !== "technician") {
    res.status(403).json({ error: "Only technician accounts can view incoming requests." });
    return;
  }

  const rows = await db.select({
    id: quoteRequestsTable.id,
    technicianId: quoteRequestsTable.technicianId,
    clientFirstName: quoteRequestsTable.clientFirstName,
    zone: quoteRequestsTable.zone,
    repairDescription: quoteRequestsTable.repairDescription,
    preferredDate: quoteRequestsTable.preferredDate,
    status: quoteRequestsTable.status,
    isDemo: quoteRequestsTable.isDemo,
    createdAt: quoteRequestsTable.createdAt,
  }).from(quoteRequestsTable)
    .innerJoin(techniciansTable, eq(quoteRequestsTable.technicianId, techniciansTable.id))
    .where(and(
      eq(techniciansTable.ownerId, req.user.id),
      eq(quoteRequestsTable.isDemo, false),
    ))
    .orderBy(desc(quoteRequestsTable.createdAt), desc(quoteRequestsTable.id));

  res.json(ListMyJobsResponse.parse(rows));
});

router.patch("/my/jobs/:id/status", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to update a job." });
    return;
  }
  if (req.user.role !== "technician") {
    res.status(403).json({ error: "Only technician accounts can update job status." });
    return;
  }

  const params = UpdateMyJobStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "This quote request is invalid." });
    return;
  }
  const body = UpdateMyJobStatusBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Choose Quoted, Accepted, or Completed." });
    return;
  }

  const [request] = await db.select({
    id: quoteRequestsTable.id,
    status: quoteRequestsTable.status,
  }).from(quoteRequestsTable)
    .innerJoin(techniciansTable, eq(quoteRequestsTable.technicianId, techniciansTable.id))
    .where(and(
      eq(quoteRequestsTable.id, params.data.id),
      eq(techniciansTable.ownerId, req.user.id),
      eq(quoteRequestsTable.isDemo, false),
    ))
    .limit(1);

  if (!request) {
    res.status(404).json({ error: "This quote request was not found on your profile." });
    return;
  }

  if (statusOrder.indexOf(body.data.status) < statusOrder.indexOf(request.status)) {
    res.status(409).json({ error: "Job statuses cannot move backward." });
    return;
  }

  const [updated] = await db.update(quoteRequestsTable)
    .set({ status: body.data.status })
    .where(eq(quoteRequestsTable.id, request.id))
    .returning({
      id: quoteRequestsTable.id,
      technicianId: quoteRequestsTable.technicianId,
      clientFirstName: quoteRequestsTable.clientFirstName,
      zone: quoteRequestsTable.zone,
      repairDescription: quoteRequestsTable.repairDescription,
      preferredDate: quoteRequestsTable.preferredDate,
      status: quoteRequestsTable.status,
      isDemo: quoteRequestsTable.isDemo,
      createdAt: quoteRequestsTable.createdAt,
    });

  res.json(UpdateMyJobStatusResponse.parse(updated));
});

export default router;
