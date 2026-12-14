import {
  GetCurrentAuthUserResponse,
  SetAccountRoleBody,
} from "@workspace/api-zod";
import { db, techniciansTable, usersTable } from "@workspace/db";
import { Router, type IRouter, type Request, type Response } from "express";
import { and, eq, isNull } from "drizzle-orm";
import * as oidc from "openid-client";
import {
  clearSession,
  createSession,
  getOidcConfig,
  getSessionId,
  ISSUER_URL,
  SESSION_COOKIE,
  SESSION_TTL,
  type SessionData,
  getSession,
  updateSession,
} from "../lib/auth";

const router: IRouter = Router();
const OIDC_COOKIE_TTL = 10 * 60 * 1000;

function getOrigin(req: Request) {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  return `${proto}://${host}`;
}

function safeReturnTo(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\"))
    return "/";
  return value;
}

function setSecureCookie(res: Response, name: string, value: string, maxAge: number) {
  res.cookie(name, value, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

function claimString(claims: Record<string, unknown>, key: string): string | null {
  const value = claims[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

async function upsertUser(claims: Record<string, unknown>) {
  const subject = claimString(claims, "sub");
  if (!subject) throw new Error("The identity provider returned no subject.");
  const userData = {
    id: subject,
    username: claimString(claims, "username"),
    email: claimString(claims, "email"),
    firstName: claimString(claims, "first_name"),
    lastName: claimString(claims, "last_name"),
    profileImageUrl: claimString(claims, "profile_image_url"),
  };
  let [user] = await db.insert(usersTable).values(userData).onConflictDoUpdate({
    target: usersTable.id,
    set: { ...userData, firstName: userData.firstName ?? usersTable.firstName, updatedAt: new Date() },
  }).returning();
  if (!user) throw new Error("The account could not be saved.");
  if (user.role === null) {
    const [existingProfile] = await db.select({ id: techniciansTable.id })
      .from(techniciansTable)
      .where(and(
        eq(techniciansTable.ownerId, user.id),
        eq(techniciansTable.isDemo, false),
      ))
      .limit(1);
    if (existingProfile) {
      [user] = await db.update(usersTable)
        .set({ role: "technician", updatedAt: new Date() })
        .where(and(eq(usersTable.id, user.id), isNull(usersTable.role)))
        .returning();
    }
  }
  return user;
}

router.get("/auth/user", (req: Request, res: Response) => {
  res.json(GetCurrentAuthUserResponse.parse({
    user: req.isAuthenticated() ? req.user : null,
  }));
});

router.get("/login", async (req: Request, res: Response) => {
  const config = await getOidcConfig();
  const callbackUrl = `${getOrigin(req)}/api/callback`;
  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  const codeVerifier = oidc.randomPKCECodeVerifier();
  const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
  const authorizationUrl = oidc.buildAuthorizationUrl(config, {
    redirect_uri: callbackUrl,
    scope: "openid email profile offline_access",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    state,
    nonce,
  });

  setSecureCookie(res, "code_verifier", codeVerifier, OIDC_COOKIE_TTL);
  setSecureCookie(res, "nonce", nonce, OIDC_COOKIE_TTL);
  setSecureCookie(res, "state", state, OIDC_COOKIE_TTL);
  setSecureCookie(res, "return_to", safeReturnTo(req.query.returnTo), OIDC_COOKIE_TTL);
  res.redirect(authorizationUrl.href);
});

router.get("/callback", async (req: Request, res: Response) => {
  const config = await getOidcConfig();
  const callbackUrl = `${getOrigin(req)}/api/callback`;
  const codeVerifier = req.cookies?.code_verifier;
  const nonce = req.cookies?.nonce;
  const expectedState = req.cookies?.state;
  const returnTo = safeReturnTo(req.cookies?.return_to);

  const clearOidcCookies = () => {
    for (const name of ["code_verifier", "nonce", "state", "return_to"])
      res.clearCookie(name, { httpOnly: true, secure: true, sameSite: "lax", path: "/" });
  };

  if (!codeVerifier || !expectedState) {
    clearOidcCookies();
    res.redirect(returnTo);
    return;
  }

  const currentUrl = new URL(`${callbackUrl}?${new URL(req.url, `http://${req.headers.host}`).searchParams}`);
  let tokens: oidc.TokenEndpointResponse & oidc.TokenEndpointResponseHelpers;
  try {
    tokens = await oidc.authorizationCodeGrant(config, currentUrl, {
      pkceCodeVerifier: codeVerifier,
      expectedNonce: nonce,
      expectedState,
      idTokenExpected: true,
    });
  } catch {
    clearOidcCookies();
    res.redirect(returnTo);
    return;
  }

  clearOidcCookies();
  const claims = tokens.claims();
  if (!claims) {
    res.redirect(returnTo);
    return;
  }

  try {
    const dbUser = await upsertUser(claims as unknown as Record<string, unknown>);
    const now = Math.floor(Date.now() / 1000);
    const user = {
      id: dbUser.id,
      username: dbUser.username,
      email: dbUser.email,
      firstName: dbUser.firstName,
      lastName: dbUser.lastName,
      profileImageUrl: dbUser.profileImageUrl,
      role: dbUser.role,
    };
    const sessionData: SessionData = {
      user,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: tokens.expiresIn() ? now + tokens.expiresIn()! : claims.exp,
    };
    const sid = await createSession(sessionData);
    setSecureCookie(res, SESSION_COOKIE, sid, SESSION_TTL);
    res.redirect(returnTo);
  } catch {
    res.redirect(returnTo);
  }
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
      session.user = {
        ...session.user,
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        profileImageUrl: user.profileImageUrl,
        role: user.role,
      };
      await updateSession(sid, session);
    }
  }

  res.json(GetCurrentAuthUserResponse.parse({
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImageUrl: user.profileImageUrl,
      role: user.role,
    },
  }));
});

router.get("/logout", async (req: Request, res: Response) => {
  const config = await getOidcConfig();
  const origin = getOrigin(req);
  const returnTo = safeReturnTo(req.query.returnTo);
  await clearSession(res, getSessionId(req));
  const replId = process.env.REPL_ID;
  if (!replId) {
    res.redirect(returnTo);
    return;
  }
  const logoutUrl = oidc.buildEndSessionUrl(config, {
    client_id: replId,
    post_logout_redirect_uri: new URL(returnTo, `${origin}/`).href,
  });
  res.redirect(logoutUrl.href);
});

export default router;
