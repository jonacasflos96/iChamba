import { Router, type IRouter } from "express";
import { desc } from "drizzle-orm";
import { db, platformTestimonialsTable } from "@workspace/db";
import { ListTestimonialsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/testimonials", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: platformTestimonialsTable.id,
      authorName: platformTestimonialsTable.authorName,
      neighborhood: platformTestimonialsTable.neighborhood,
      avatarUrl: platformTestimonialsTable.avatarUrl,
      stars: platformTestimonialsTable.stars,
      quote: platformTestimonialsTable.quote,
      isDemo: platformTestimonialsTable.isDemo,
      createdAt: platformTestimonialsTable.createdAt,
    })
    .from(platformTestimonialsTable)
    .orderBy(desc(platformTestimonialsTable.createdAt), desc(platformTestimonialsTable.id));

  res.json(ListTestimonialsResponse.parse(rows));
});

export default router;
