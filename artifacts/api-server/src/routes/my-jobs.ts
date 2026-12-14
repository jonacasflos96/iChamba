import { isNotNull, and, desc, eq, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { db, quoteRequestsTable, techniciansTable } from "@workspace/db";
import {
  ListMyJobsResponse,
  UpdateMyJobStatusBody,
  UpdateMyJobStatusParams,
  UpdateMyJobStatusResponse,
} from "@workspace/api-zod";

export function jobsRouter(demo = false): IRouter {
  const router: IRouter = Router();
  const scope = (uid: string) =>
    demo
      ? and(
          eq(techniciansTable.isDemo, true),
          eq(quoteRequestsTable.isDemo, true),
          isNotNull(quoteRequestsTable.clientId),
        )
      : and(
          eq(techniciansTable.ownerId, uid),
          eq(techniciansTable.isDemo, false),
          eq(quoteRequestsTable.isDemo, false),
        );

  router.get("/jobs", async (req, res): Promise<void> => {
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: "Sign-in is required to view your jobs." });
      return;
    }
    if (!demo && req.user.role !== "technician") {
      res
        .status(403)
        .json({
          error: "Only technician accounts can view incoming requests.",
        });
      return;
    }

    const rows = await db
      .select({
        id: quoteRequestsTable.id,
        technicianId: quoteRequestsTable.technicianId,
        clientFirstName: quoteRequestsTable.clientFirstName,
        ...(demo
          ? {
              demoTechnician: techniciansTable.firstName,
              demoRead: quoteRequestsTable.demoRead,
            }
          : {}),
        zone: quoteRequestsTable.zone,
        repairDescription: quoteRequestsTable.repairDescription,
        preferredDate: quoteRequestsTable.preferredDate,
        preferredTime: quoteRequestsTable.preferredTime,
        service: sql<string>`coalesce(${quoteRequestsTable.service}, ${techniciansTable.trade})`,
        priceCents: quoteRequestsTable.priceCents,
        proposedDate: quoteRequestsTable.proposedDate,
        proposedTime: quoteRequestsTable.proposedTime,
        status: quoteRequestsTable.status,
        isDemo: quoteRequestsTable.isDemo,
        createdAt: quoteRequestsTable.createdAt,
      })
      .from(quoteRequestsTable)
      .innerJoin(
        techniciansTable,
        eq(quoteRequestsTable.technicianId, techniciansTable.id),
      )
      .where(and(scope(req.user.id)))
      .orderBy(desc(quoteRequestsTable.createdAt), desc(quoteRequestsTable.id));

    res.json(ListMyJobsResponse.parse(rows));
  });

  router.patch("/jobs/:id/status", async (req, res): Promise<void> => {
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: "Sign-in is required to update a job." });
      return;
    }
    if (!demo && req.user.role !== "technician") {
      res
        .status(403)
        .json({ error: "Only technician accounts can update job status." });
      return;
    }

    const params = UpdateMyJobStatusParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: "This quote request is invalid." });
      return;
    }
    const body = UpdateMyJobStatusBody.safeParse(req.body);
    if (!body.success) {
      res
        .status(400)
        .json({ error: "Check the status, price and appointment time." });
      return;
    }

    const [request] = await db
      .select({
        id: quoteRequestsTable.id,
        status: quoteRequestsTable.status,
        priceCents: quoteRequestsTable.priceCents,
        proposedTime: quoteRequestsTable.proposedTime,
      })
      .from(quoteRequestsTable)
      .innerJoin(
        techniciansTable,
        eq(quoteRequestsTable.technicianId, techniciansTable.id),
      )
      .where(and(eq(quoteRequestsTable.id, params.data.id), scope(req.user.id)))
      .limit(1);

    if (!request) {
      res
        .status(404)
        .json({ error: "This quote request was not found on your profile." });
      return;
    }

    const { status, priceCents, proposedDate, proposedTime } = body.data;
    const allowed =
      status === "Completed"
        ? request.status === "Accepted"
        : ["New", "Quoted"].includes(request.status);
    if (
      status === "Accepted" &&
      (request.priceCents != null || request.proposedTime != null)
    ) {
      res
        .status(409)
        .json({ error: "Only the requester can accept a proposal." });
      return;
    }
    if (!allowed) {
      res
        .status(409)
        .json({ error: "This booking cannot move to that status." });
      return;
    }
    if (
      status === "Quoted" &&
      ((demo ? !priceCents && !proposedTime : !priceCents || !proposedTime) ||
        !proposedDate ||
        !Number.isFinite(Date.parse(proposedDate)) ||
        new Date(proposedDate).toISOString().slice(0, 10) !== proposedDate)
    ) {
      res.status(400).json({ error: "Enter a valid price, date and time." });
      return;
    }
    const [updated] = await db
      .update(quoteRequestsTable)
      .set(
        status === "Quoted"
          ? {
              status,
              priceCents: priceCents ?? null,
              proposedDate,
              proposedTime: proposedTime ?? null,
              demoRead: demo,
            }
          : { status, demoRead: demo },
      )
      .where(
        and(
          eq(quoteRequestsTable.id, request.id),
          eq(quoteRequestsTable.status, request.status),
        ),
      )
      .returning({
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
        createdAt: quoteRequestsTable.createdAt,
      });

    if (!updated) {
      res.status(409).json({ error: "Booking changed. Please refresh." });
      return;
    }
    res.json(UpdateMyJobStatusResponse.parse(updated));
  });

  return router;
}
const mine: IRouter = Router();
mine.use("/my", jobsRouter());
export default mine;
