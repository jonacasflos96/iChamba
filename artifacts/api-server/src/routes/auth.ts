import {
  GetCurrentAuthUserResponse,
} from "@workspace/api-zod";
import { db, usersTable } from "@workspace/db";
import { Router, type IRouter, type Request, type Response } from "express";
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
  const [user] = await db.insert(usersTable).values(userData).onConflictDoUpdate({
    target: usersTable.id,
    set: { ...userData, updatedAt: new Date() },
  }).returning();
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
