import { isServiceArea } from "../lib/areas";
import {requirePortrait} from "./portraits";
import {requireRole} from "../middlewares/authMiddleware";
import { Router, type IRouter } from "express";
import { and, avg, count, desc, eq, inArray, lte, ne, sql } from "drizzle-orm";
import { db, demoClientsTable, quoteRequestsTable, ratingsTable, techniciansTable } from "@workspace/db";
import {
  CreateTechnicianBody,
  CreateTechnicianResponse,
  ListTechniciansResponse,
  GetMyTechnicianProfileResponse,
  UpdateMyTechnicianProfileBody,
  UpdateMyTechnicianProfileResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const publicFields = {
  id: techniciansTable.id,
  firstName: techniciansTable.firstName,
  trade: techniciansTable.trade,
  zone: techniciansTable.zone,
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
  createdAt: techniciansTable.createdAt,
};

const directoryFields = {
  ...publicFields,
  demoCompletedJobs: techniciansTable.demoCompletedJobs,
};

router.get("/technicians", async (_req, res): Promise<void> => {
  const rows = await db
    .select(directoryFields)
    .from(techniciansTable)
    .where(eq(techniciansTable.status, "Verified"))
    .orderBy(desc(techniciansTable.createdAt), desc(techniciansTable.id));

  if (rows.length === 0) {
    res.json(ListTechniciansResponse.parse([]));
    return;
  }

  const technicianIds = rows.map((technician) => technician.id);
  const [completedRows, averageRows] = await Promise.all([
    db
      .select({
        technicianId: quoteRequestsTable.technicianId,
        completedJobs: count(),
      })
      .from(quoteRequestsTable)
      .where(and(
        inArray(quoteRequestsTable.technicianId, technicianIds),
        eq(quoteRequestsTable.status, "Completed"),
        eq(quoteRequestsTable.isDemo, false),
      ))
      .groupBy(quoteRequestsTable.technicianId),
    db
      .select({
        technicianId: ratingsTable.technicianId,
        averageRating: avg(ratingsTable.stars),
      })
      .from(ratingsTable)
      .where(inArray(ratingsTable.technicianId, technicianIds))
      .groupBy(ratingsTable.technicianId),
  ]);

  const rankedComments = db
    .select({
      id: ratingsTable.id,
      technicianId: ratingsTable.technicianId,
      stars: ratingsTable.stars,
      comment: ratingsTable.comment,
      isDemo: ratingsTable.isDemo,
      serviceHired: ratingsTable.serviceHired,
      reviewerName: sql<string | null>`${demoClientsTable.firstName}`.as("reviewer_name"),
      reviewerAvatarUrl: demoClientsTable.avatarUrl,
      reviewerZone: sql<string | null>`${demoClientsTable.zone}`.as("reviewer_zone"),
      createdAt: ratingsTable.createdAt,
      rank: sql<number>`row_number() over (
        partition by ${ratingsTable.technicianId}
        order by ${ratingsTable.createdAt} desc, ${ratingsTable.id} desc
      )`.as("rank"),
    })
    .from(ratingsTable)
    .leftJoin(quoteRequestsTable, eq(ratingsTable.quoteRequestId, quoteRequestsTable.id))
    .leftJoin(demoClientsTable, eq(quoteRequestsTable.demoClientId, demoClientsTable.id))
    .where(and(
      inArray(ratingsTable.technicianId, technicianIds),
      ne(ratingsTable.comment, ""),
    ))
    .as("ranked_comments");
  const commentRows = await db
    .select({
      id: rankedComments.id,
      technicianId: rankedComments.technicianId,
      stars: rankedComments.stars,
      comment: rankedComments.comment,
      isDemo: rankedComments.isDemo,
      serviceHired: rankedComments.serviceHired,
      reviewerName: rankedComments.reviewerName,
      reviewerAvatarUrl: rankedComments.reviewerAvatarUrl,
      reviewerZone: rankedComments.reviewerZone,
      createdAt: rankedComments.createdAt,
    })
    .from(rankedComments)
    .where(lte(rankedComments.rank, 3))
    .orderBy(desc(rankedComments.createdAt), desc(rankedComments.id));

  const completedByTechnician = new Map(completedRows.map((row) => [row.technicianId, row.completedJobs]));
  const averageByTechnician = new Map(averageRows.map((row) => [
    row.technicianId,
    row.averageRating === null ? null : Math.round(Number(row.averageRating) * 10) / 10,
  ]));
  const commentsByTechnician = new Map<number, {
    stars: number;
    comment: string;
    isDemo: boolean;
    reviewerName: string | null;
    reviewerAvatarUrl: string | null;
    reviewerZone: string | null;
    serviceHired: string | null;
    createdAt: Date;
  }[]>();
  for (const row of commentRows) {
    const comments = commentsByTechnician.get(row.technicianId) ?? [];
    comments.push({
      stars: row.stars,
      comment: row.comment,
      isDemo: row.isDemo,
      reviewerName: row.reviewerName,
      reviewerAvatarUrl: row.reviewerAvatarUrl,
      reviewerZone: row.reviewerZone,
      serviceHired: row.serviceHired,
      createdAt: row.createdAt,
    });
    commentsByTechnician.set(row.technicianId, comments);
  }

  res.json(ListTechniciansResponse.parse(rows.map((technician) => {
    const { demoCompletedJobs, ...publicTechnician } = technician;
    return {
      ...publicTechnician,
      averageRating: averageByTechnician.get(technician.id) ?? null,
      completedJobs: technician.isDemo
        ? demoCompletedJobs
        : completedByTechnician.get(technician.id) ?? 0,
      recentComments: commentsByTechnician.get(technician.id) ?? [],
    };
  })));
});

router.post("/technicians", requireRole("technician"), requirePortrait, async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.sendStatus(401); return; }
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    res.status(400).json({ error: "Please check the profile details." });
    return;
  }

  const normalizedBody = {
    ...body,
    firstName: typeof body.firstName === "string" ? body.firstName.trim() : body.firstName,
    zone: typeof body.zone === "string" ? body.zone.trim() : body.zone,
    description:
      typeof body.description === "string" ? body.description.trim() : body.description,
    whatsappPhone:
      typeof body.whatsappPhone === "string"
        ? body.whatsappPhone.trim().replace(/[\s()-]/g, "")
        : body.whatsappPhone,
  };
  if (!isServiceArea(normalizedBody.zone)) {
    res.status(400).json({ error: "Choose your neighborhood from the list." });
    return;
  }
  const parsed = CreateTechnicianBody.safeParse(normalizedBody);

  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const messages: Record<string, string> = {
      firstName: "Enter a first name between 2 and 80 characters.",
      trade: "Choose a valid trade.",
      zone: "Enter a service area between 3 and 120 characters.",
      whatsappPhone: "Enter a WhatsApp number with exactly 10 digits.",
      yearsExperience: "Enter whole years of experience from 0 to 70.",
      startingPriceMxn: "Enter a whole starting price from €1 to €1,000,000.",
      description: "Enter a description of your work, up to 280 characters.",
    };
    res.status(400).json({ error: messages[String(field)] ?? "Please check each profile field and try again." });
    return;
  }

  const phoneDigits = parsed.data.whatsappPhone.replace(/\D/g, "");
  if (phoneDigits.length !== 10) {
    res.status(400).json({ error: "Enter a WhatsApp number with exactly 10 digits." });
    return;
  }

  const [existingProfile] = await db.select({ id: techniciansTable.id })
    .from(techniciansTable)
    .where(and(eq(techniciansTable.ownerId, req.user.id), eq(techniciansTable.isDemo, false)))
    .limit(1);
  if (existingProfile) {
    res.status(409).json({ error: "Your technician profile already exists. Edit it from My profile." });
    return;
  }

  const [created] = await db
    .insert(techniciansTable)
    .values({
      ...parsed.data,
      ownerId: req.user.id,
      whatsappPhone:
        phoneDigits.length === 10 ? `+52${phoneDigits}` : `+${phoneDigits}`,
    })
    .returning(publicFields);

  res.status(201).json(CreateTechnicianResponse.parse(created));
});

router.get("/my/technician-profile", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to view your profile." });
    return;
  }
  if (req.user.role !== "technician") {
    res.status(403).json({ error: "Only technician accounts can view a technician profile." });
    return;
  }

  const [profile] = await db.select({
    id: techniciansTable.id,
    firstName: techniciansTable.firstName,
    portraitUrl: techniciansTable.portraitUrl,
    trade: techniciansTable.trade,
    zone: techniciansTable.zone,
    whatsappPhone: techniciansTable.whatsappPhone,
    yearsExperience: techniciansTable.yearsExperience,
    startingPriceMxn: techniciansTable.startingPriceMxn,
    description: techniciansTable.description,
    status: techniciansTable.status,
    createdAt: techniciansTable.createdAt,
  }).from(techniciansTable)
    .where(and(eq(techniciansTable.ownerId, req.user.id), eq(techniciansTable.isDemo, false)))
    .orderBy(desc(techniciansTable.createdAt), desc(techniciansTable.id))
    .limit(1);

  res.set("Cache-Control","private, no-store").json(GetMyTechnicianProfileResponse.parse({ profile: profile ?? null }));
});

router.patch("/my/technician-profile", requireRole("technician"), requirePortrait, async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.sendStatus(401); return; }
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    res.status(400).json({ error: "Please check the profile details." });
    return;
  }

  const normalizedBody = {
    ...body,
    firstName: typeof body.firstName === "string" ? body.firstName.trim() : body.firstName,
    zone: typeof body.zone === "string" ? body.zone.trim() : body.zone,
    description: typeof body.description === "string" ? body.description.trim() : body.description,
    whatsappPhone: typeof body.whatsappPhone === "string"
      ? body.whatsappPhone.trim().replace(/[\s()-]/g, "")
      : body.whatsappPhone,
  };
  if (!isServiceArea(normalizedBody.zone)) {
    res.status(400).json({ error: "Choose your neighborhood from the list." });
    return;
  }
  const parsed = UpdateMyTechnicianProfileBody.safeParse(normalizedBody);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const messages: Record<string, string> = {
      firstName: "Enter a first name between 2 and 80 characters.",
      trade: "Choose a valid trade.",
      zone: "Enter a service area between 3 and 120 characters.",
      whatsappPhone: "Enter a WhatsApp number with exactly 10 digits.",
      yearsExperience: "Enter whole years of experience from 0 to 70.",
      startingPriceMxn: "Enter a whole starting price from €1 to €1,000,000.",
      description: "Enter a description of your work, up to 280 characters.",
    };
    res.status(400).json({ error: messages[String(field)] ?? "Please check each profile field and try again." });
    return;
  }

  const phoneDigits = parsed.data.whatsappPhone.replace(/\D/g, "");
  if (phoneDigits.length !== 10) {
    res.status(400).json({ error: "Enter a WhatsApp number with exactly 10 digits." });
    return;
  }

  const [updated] = await db.update(techniciansTable)
    .set({
      ...parsed.data,
      whatsappPhone: `+52${phoneDigits}`,
    })
    .where(and(
      eq(techniciansTable.ownerId, req.user.id),
      eq(techniciansTable.isDemo, false),
    ))
    .returning({
      id: techniciansTable.id,
      firstName: techniciansTable.firstName,
    portraitUrl: techniciansTable.portraitUrl,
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
    res.status(404).json({ error: "Create your technician profile before updating it." });
    return;
  }
  res.json(UpdateMyTechnicianProfileResponse.parse(updated));
});

export default router;
