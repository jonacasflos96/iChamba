import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router, type IRouter, type Request, type Response } from "express";

// Demo photos (technician portraits, reviewer and testimonial avatars) ship
// with the code in artifacts/api-server/demo-assets instead of Replit App Storage.
const router: IRouter = Router();
const assetsDir =
  process.env.DEMO_ASSETS_DIR ??
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "demo-assets");

router.get(
  "/storage/public-objects/*filePath",
  (req: Request, res: Response): void => {
    const raw = req.params.filePath;
    const filePath = Array.isArray(raw) ? raw.join("/") : String(raw);
    if (!/^[a-z0-9-]+\.(jpg|jpeg|png|webp)$/i.test(filePath)) {
      res.status(404).json({ error: "File not found" });
      return;
    }
    res.sendFile(path.join(assetsDir, filePath), {
      maxAge: "365d",
      immutable: true,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    }, (err) => {
      if (err && !res.headersSent) res.status(404).json({ error: "File not found" });
    });
  },
);

export default router;
