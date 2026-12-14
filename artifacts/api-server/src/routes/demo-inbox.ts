import { Router, type IRouter } from "express";
import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { db, messagesTable, quoteRequestsTable as jobs } from "@workspace/db";
import {
  GetDemoUnreadResponse,
  ReadDemoJobsBody,
  ReadDemoJobsResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/authMiddleware";
import { messagesRouter } from "./messages";
import { jobsRouter } from "./my-jobs";

const router: IRouter = Router();
router.use(requireAdmin, (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
router.use(messagesRouter(true));
router.use(jobsRouter(true));
router.get("/unread", async (_req, res): Promise<void> => {
  const { rows } = await db.execute(sql`select
  (select count(*)::int from ${jobs} where is_demo and client_id is not null and not demo_read) as bookings,
  (select count(*)::int from ${messagesTable} where is_demo and not demo_reply and not is_read) as messages`);
  res.json(GetDemoUnreadResponse.parse(rows[0]));
});
router.post("/jobs/read", async (req, res): Promise<void> => {
  const body = ReadDemoJobsBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid booking." });
    return;
  }
  await db
    .update(jobs)
    .set({ demoRead: true })
    .where(
      and(
        eq(jobs.isDemo, true),
        isNotNull(jobs.clientId),
        eq(jobs.demoRead, false),
        lte(jobs.id, body.data.through),
      ),
    );
  res.json(ReadDemoJobsResponse.parse({ success: true }));
});
export default router;
