import { createHash, randomUUID } from "node:crypto";
import express, { Router, type IRouter, type RequestHandler } from "express";
import sharp from "sharp";
import { and, eq } from "drizzle-orm";
import { db, storedFilesTable, techniciansTable } from "@workspace/db";
import {
  ConfirmPortraitBody,
  ConfirmPortraitResponse,
  RequestPortraitUploadBody,
  RequestPortraitUploadResponse,
  GetPortraitParams,
} from "@workspace/api-zod";
import { requireRole } from "../middlewares/authMiddleware";

// Profile photos are stored in Postgres (table stored_files), so the app
// only needs one free database and no separate file storage service.
const router: IRouter = Router();
const maxBytes = 5 * 1024 * 1024;
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const ownerKey = (uid: string) => createHash("sha256").update(uid).digest("hex");
const stagingKey = (uid: string, id: string) => `portraits/incoming/${ownerKey(uid)}/${id}`;
const photoKey = (id: string) => `portraits/ready/${id}.webp`;
const pathFor = (id: string) => `/api/portraits/${id}`;
const isUuid = (id: string) => GetPortraitParams.safeParse({ id }).success;

async function readFile(key: string) {
  const [row] = await db.select().from(storedFilesTable).where(eq(storedFilesTable.key, key)).limit(1);
  return row ?? null;
}

router.use("/my/portrait", requireRole("technician"));

router.post("/my/portrait/upload", async (req, res): Promise<void> => {
  const input = RequestPortraitUploadBody.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: "Choose a JPG, PNG or WEBP photo up to 5 MB." });
    return;
  }
  const id = randomUUID();
  res
    .set("Cache-Control", "no-store")
    .json(RequestPortraitUploadResponse.parse({ id, uploadUrl: `/api/my/portrait/blob/${id}` }));
});

// The browser sends the raw photo here (same origin, so the session cookie is included).
router.put(
  "/my/portrait/blob/:id",
  express.raw({ type: allowedTypes, limit: maxBytes }),
  async (req, res): Promise<void> => {
    const id = String(req.params.id);
    const contentType = String(req.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase();
    if (!isUuid(id) || !allowedTypes.includes(contentType) || !Buffer.isBuffer(req.body) || !req.body.length) {
      res.status(400).json({ error: "Choose a JPG, PNG or WEBP photo up to 5 MB." });
      return;
    }
    const owner = ownerKey(req.user!.id);
    await db.insert(storedFilesTable)
      .values({ key: stagingKey(req.user!.id, id), ownerKey: owner, contentType, data: req.body })
      .onConflictDoUpdate({ target: storedFilesTable.key, set: { contentType, data: req.body } });
    res.status(200).end();
  },
);

router.post("/my/portrait/confirm", async (req, res): Promise<void> => {
  const input = ConfirmPortraitBody.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: "Invalid upload. Choose your photo again." });
    return;
  }
  const uid = req.user!.id;
  const key = stagingKey(uid, input.data.id);
  try {
    const source = await readFile(key);
    if (!source) {
      res.status(400).json({ error: "Upload not found. Choose your photo again." });
      return;
    }
    if (source.data.length > maxBytes) {
      res.status(400).json({ error: "Your photo exceeds 5 MB." });
      return;
    }
    let output: Buffer;
    try {
      const image = sharp(source.data, { limitInputPixels: 64000000, failOn: "warning" });
      const meta = await image.metadata();
      if (!["jpeg", "png", "webp"].includes(meta.format ?? "") || source.contentType !== `image/${meta.format}`)
        throw new Error("format");
      output = await image
        .rotate()
        .resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      res.status(400).json({ error: "This photo could not be read. Choose a valid JPG, PNG or WEBP image." });
      return;
    }
    // Only serve the decoded, metadata-free copy, never the raw upload.
    const id = randomUUID();
    await db.insert(storedFilesTable).values({
      key: photoKey(id),
      ownerKey: ownerKey(uid),
      contentType: "image/webp",
      data: output,
    });
    res.json(ConfirmPortraitResponse.parse({ portraitUrl: pathFor(id) }));
  } catch (error) {
    req.log.error({ err: error }, "Could not store portrait");
    res.status(503).json({ error: "Could not store your photo. Please try uploading again." });
  } finally {
    await db.delete(storedFilesTable).where(eq(storedFilesTable.key, key))
      .catch(() => req.log.warn("Temporary portrait cleanup failed"));
  }
});

export const requirePortrait: RequestHandler = async (req, res, next) => {
  const url = req.body?.portraitUrl;
  const id = typeof url === "string" ? url.split("/").at(-1) ?? "" : "";
  if (!id || !isUuid(id) || pathFor(id) !== url) {
    res.status(400).json({ error: "Upload a profile photo before saving." });
    return;
  }
  try {
    const [row] = await db.select({ ownerKey: storedFilesTable.ownerKey })
      .from(storedFilesTable).where(eq(storedFilesTable.key, photoKey(id))).limit(1);
    if (!row) {
      res.status(400).json({ error: "Photo not found. Please upload it again." });
      return;
    }
    if (row.ownerKey !== ownerKey(req.user!.id)) {
      res.status(403).json({ error: "Upload your own profile photo." });
      return;
    }
  } catch {
    res.status(503).json({ error: "Could not verify your photo. Please retry saving." });
    return;
  }
  next();
};

router.get("/portraits/:id", async (req, res): Promise<void> => {
  const parsed = GetPortraitParams.safeParse(req.params);
  if (!parsed.success) {
    res.sendStatus(404);
    return;
  }
  const { id } = parsed.data;
  try {
    const object = await readFile(photoKey(id));
    if (!object) {
      res.sendStatus(404);
      return;
    }
    const owner = req.isAuthenticated() && object.ownerKey === ownerKey(req.user.id);
    if (!owner) {
      const [published] = await db
        .select({ id: techniciansTable.id })
        .from(techniciansTable)
        .where(and(eq(techniciansTable.portraitUrl, pathFor(id)), eq(techniciansTable.status, "Verified")))
        .limit(1);
      if (!published) {
        res.sendStatus(404);
        return;
      }
    }
    res
      .set({ "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" })
      .type("image/webp")
      .send(object.data);
  } catch {
    res.sendStatus(503);
  }
});

export default router;
