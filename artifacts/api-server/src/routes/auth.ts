import {
  GetCurrentAuthUserResponse,
  LoginWithEmailBody,
  RegisterWithEmailBody,
  SetAccountRoleBody,
} from "@workspace/api-zod";
import { db, techniciansTable, usersTable, type User } from "@workspace/db";
import { Router, type IRouter, type Request, type Response } from "express";
import { and, eq, isNull, sql } from "drizzle-orm";
import {
  clearSession,
  cookieOptions,
  createSession,
  getSessionId,
  hashPassword,
  isAdminEmail,
  SESSION_COOKIE,
  SESSION_TTL,
  getSession,
  updateSession,
  verifyPassword,
} from "../lib/auth";

const router: IRouter = Router();

function safeReturnTo(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\"))
    return "/";
  return value;
}

function toAuthUser(user: User) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    profileImageUrl: user.profileImageUrl,
    role: user.role,
    isAdmin: isAdminEmail(user.email),
  };
}

async function startSession(res: Response, user: User) {
  const sid = await createSession({ user: toAuthUser(user) });
  res.cookie(SESSION_COOKIE, sid, cookieOptions(SESSION_TTL));
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

router.get("/auth/user", (req: Request, res: Response) => {
  res.json(GetCurrentAuthUserResponse.parse({
    user: req.isAuthenticated() ? req.user : null,
  }));
});

router.post("/auth/register", async (req: Request, res: Response) => {
  const body = RegisterWithEmailBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Enter a valid email and a password of at least 8 characters." });
    return;
  }
  const email = normalizeEmail(body.data.email);
  const [existing] = await db.select({ id: usersTable.id }).from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${email}`).limit(1);
  if (existing) {
    res.status(409).json({ error: "An account with this email already exists. Sign in instead." });
    return;
  }
  const [user] = await db.insert(usersTable).values({
    email,
    passwordHash: await hashPassword(body.data.password),
  }).returning();
  if (!user) {
    res.status(500).json({ error: "The account could not be created." });
    return;
  }
  await startSession(res, user);
  res.json(GetCurrentAuthUserResponse.parse({ user: toAuthUser(user) }));
});

router.post("/auth/login", async (req: Request, res: Response) => {
  const body = LoginWithEmailBody.safeParse(req.body);
  if (!body.success) {
    res.status(401).json({ error: "Wrong email or password." });
    return;
  }
  const email = normalizeEmail(body.data.email);
  const [user] = await db.select().from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${email}`).limit(1);
  if (!user || !(await verifyPassword(body.data.password, user.passwordHash))) {
    res.status(401).json({ error: "Wrong email or password." });
    return;
  }
  await startSession(res, user);
  res.json(GetCurrentAuthUserResponse.parse({ user: toAuthUser(user) }));
});

// Old links to /api/login keep working: they open the sign-in page.
router.get("/login", (req: Request, res: Response) => {
  res.redirect(`/login?returnTo=${encodeURIComponent(safeReturnTo(req.query.returnTo))}`);
});

router.post("/auth/role", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required to choose an account type." });
    return;
  }

  const body = SetAccountRoleBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Choose whether you need a technician or offer services." });
    return;
  }

  let [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id)).limit(1);
  if (!user) {
    res.status(404).json({ error: "Your account could not be found." });
    return;
  }
  if (user.role && user.role !== body.data.role) {
    res.status(409).json({ error: "Your account type has already been selected." });
    return;
  }
  if (!user.role && body.data.role === "client") {
    const [existingProfile] = await db.select({ id: techniciansTable.id })
      .from(techniciansTable)
      .where(and(
        eq(techniciansTable.ownerId, user.id),
        eq(techniciansTable.isDemo, false),
      ))
      .limit(1);
    if (existingProfile) {
      res.status(409).json({ error: "This account already owns a technician profile. Choose the technician account type." });
      return;
    }
  }
  if (!user.role) {
    [user] = await db.update(usersTable)
      .set({ role: body.data.role, updatedAt: new Date() })
      .where(and(eq(usersTable.id, req.user.id), isNull(usersTable.role)))
      .returning();
    if (!user) {
      [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id)).limit(1);
    }
    if (!user || user.role !== body.data.role) {
      res.status(409).json({ error: "Your account type was selected in another session." });
      return;
    }
  }

  if (user.role === "client" && !user.firstName?.trim() && body.data.firstName !== undefined) {
    const firstName = body.data.firstName.trim();
    if (!firstName) {
      res.status(400).json({ error: "Enter your first name." });
      return;
    }
    [user] = await db.update(usersTable).set({ firstName })
      .where(eq(usersTable.id, user.id)).returning();
  }
  const sid = getSessionId(req);
  if (sid) {
    const session = await getSession(sid);
    if (session) {
      session.user = toAuthUser(user);
      await updateSession(sid, session);
    }
  }

  res.json(GetCurrentAuthUserResponse.parse({ user: toAuthUser(user) }));
});

router.get("/logout", async (req: Request, res: Response) => {
  await clearSession(res, getSessionId(req));
  res.redirect(safeReturnTo(req.query.returnTo));
});

export default router;
