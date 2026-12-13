import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, techniciansTable } from "@workspace/db";
import {
  CreateTechnicianBody,
  CreateTechnicianResponse,
  ListTechniciansResponse,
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
  createdAt: techniciansTable.createdAt,
};

router.get("/technicians", async (_req, res): Promise<void> => {
  const rows = await db
    .select(publicFields)
    .from(techniciansTable)
    .where(eq(techniciansTable.status, "Verified"))
    .orderBy(desc(techniciansTable.createdAt), desc(techniciansTable.id));

  res.json(ListTechniciansResponse.parse(rows));
});

router.post("/technicians", async (req, res): Promise<void> => {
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
        ? body.whatsappPhone.trim().replace(/[^\d+]/g, "")
        : body.whatsappPhone,
  };
  const parsed = CreateTechnicianBody.safeParse(normalizedBody);

  if (!parsed.success) {
    res.status(400).json({ error: "Please check the profile details and try again." });
    return;
  }

  const phoneDigits = parsed.data.whatsappPhone.replace(/\D/g, "");
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    res.status(400).json({ error: "Enter a valid WhatsApp number." });
    return;
  }

  const [created] = await db
    .insert(techniciansTable)
    .values({
      ...parsed.data,
      whatsappPhone:
        phoneDigits.length === 10 ? `+52${phoneDigits}` : `+${phoneDigits}`,
    })
    .returning(publicFields);

  res.status(201).json(CreateTechnicianResponse.parse(created));
});

export default router;
