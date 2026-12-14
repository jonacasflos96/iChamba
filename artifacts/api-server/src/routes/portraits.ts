import { createHash, randomUUID } from "node:crypto";
import { Router, type IRouter, type RequestHandler } from "express";
import sharp from "sharp";
import { and, eq } from "drizzle-orm";
import { db, techniciansTable } from "@workspace/db";
import {
  ConfirmPortraitBody,
  ConfirmPortraitResponse,
  RequestPortraitUploadBody,
  RequestPortraitUploadResponse,
  GetPortraitParams,
} from "@workspace/api-zod";
import {
  objectStorageClient,
  ObjectStorageService,
  parseObjectPath,
  signObjectURL,
} from "../lib/objectStorage";
import { requireRole } from "../middlewares/authMiddleware";

const router: IRouter = Router();
const storage = new ObjectStorageService();
const maxBytes = 5 * 1024 * 1024;
const ownerKey = (uid: string) =>
  createHash("sha256").update(uid).digest("hex");
const location = (path: string) =>
  parseObjectPath(
    `${storage.getPrivateObjectDir().replace(/\/$/, "")}/portraits/${path}`,
  );
function file(path: string) {
  const { bucketName, objectName } = location(path);
  return objectStorageClient.bucket(bucketName).file(objectName);
}
const staging = (uid: string, id: string) => `incoming/${ownerKey(uid)}/${id}`;
const photo = (id: string) => file(`ready/${id}.webp`);
const pathFor = (id: string) => `/api/portraits/${id}`;
const missing = (error: unknown) => (error as { code?: number })?.code === 404;

router.use("/my/portrait", requireRole("technician"));
router.post("/my/portrait/upload", async (req, res): Promise<void> => {
  const input = RequestPortraitUploadBody.safeParse(req.body);
  if (!input.success) {
    res
      .status(400)
      .json({ error: "Choose a JPG, PNG or WEBP photo up to 5 MB." });
    return;
  }
  try {
    const id = randomUUID();
    const uploadUrl = await signObjectURL({
      ...location(staging(req.user!.id, id)),
      method: "PUT",
      ttlSec: 600,
    });
    res
      .set("Cache-Control", "no-store")
      .json(RequestPortraitUploadResponse.parse({ id, uploadUrl }));
  } catch {
    res
      .status(503)
      .json({ error: "Photo storage is unavailable. Please try again later." });
  }
});

router.post("/my/portrait/confirm", async (req, res): Promise<void> => {
  const input = ConfirmPortraitBody.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: "Invalid upload. Choose your photo again." });
    return;
  }
  const uid = req.user!.id;
  try {
    const source = file(staging(uid, input.data.id));
    const [info] = await source.getMetadata();
    try {
      if (!Number(info.size) || Number(info.size) > maxBytes) {
        res.status(400).json({ error: "Choose a non-empty photo up to 5 MB." });
        return;
      }
      const [bytes] = await source.download({ start: 0, end: maxBytes });
      if (bytes.length > maxBytes) {
        res.status(400).json({ error: "Your photo exceeds 5 MB." });
        return;
      }
      let output: Buffer;
      try {
        const image = sharp(bytes, {
          limitInputPixels: 64000000,
          failOn: "warning",
        });
        const meta = await image.metadata();
        if (
          !["jpeg", "png", "webp"].includes(meta.format) ||
          info.contentType !== `image/${meta.format}`
        )
          throw new Error("format");
        output = await image
          .rotate()
          .resize({
            width: 1200,
            height: 1200,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 88 })
          .toBuffer();
      } catch {
        res
          .status(400)
          .json({
            error:
              "This photo could not be read. Choose a valid JPG, PNG or WEBP image.",
          });
        return;
      }
      // Only serve the decoded, metadata-free copy, never the writable staging object.
      const id = randomUUID();
      await photo(id).save(output, {
        resumable: false,
        metadata: {
          contentType: "image/webp",
          metadata: { owner: ownerKey(uid) },
        },
      });
      res.json(ConfirmPortraitResponse.parse({ portraitUrl: pathFor(id) }));
    } finally {
      await source
        .delete({ ignoreNotFound: true })
        .catch(() => req.log.warn("Temporary portrait cleanup failed"));
    }
  } catch (error) {
    res
      .status(missing(error) ? 400 : 503)
      .json({
        error: missing(error)
          ? "Upload not found. Choose your photo again."
          : "Could not store your photo. Please try uploading again.",
      });
  }
});

export const requirePortrait: RequestHandler = async (req, res, next) => {
  const url = req.body?.portraitUrl;
  const id = typeof url === "string" ? url.split("/").at(-1) : "";
  if (
    !id ||
    !GetPortraitParams.safeParse({ id }).success ||
    pathFor(id) !== url
  ) {
    res.status(400).json({ error: "Upload a profile photo before saving." });
    return;
  }
  try {
    const [metadata] = await photo(id).getMetadata();
    if (metadata.metadata?.owner !== ownerKey(req.user!.id)) {
      res.status(403).json({ error: "Upload your own profile photo." });
      return;
    }
  } catch (error) {
    res
      .status(missing(error) ? 400 : 503)
      .json({
        error: missing(error)
          ? "Photo not found. Please upload it again."
          : "Could not verify your photo. Please retry saving.",
      });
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
    const object = photo(id);
    const [info] = await object.getMetadata();
    const owner =
      req.isAuthenticated() && info.metadata?.owner === ownerKey(req.user.id);
    if (!owner) {
      const [published] = await db
        .select({ id: techniciansTable.id })
        .from(techniciansTable)
        .where(
          and(
            eq(techniciansTable.portraitUrl, pathFor(id)),
            eq(techniciansTable.status, "Verified"),
          ),
        )
        .limit(1);
      if (!published) {
        res.sendStatus(404);
        return;
      }
    }
    const [bytes] = await object.download();
    res
      .set({
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      })
      .type("image/webp")
      .send(bytes);
  } catch (error) {
    res.sendStatus(missing(error) ? 404 : 503);
  }
});
export default router;
