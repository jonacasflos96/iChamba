import type { AuthUser } from "@workspace/api-zod";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import {
  clearSession,
  getSession,
  getSessionId,
  isAdminEmail,
} from "../lib/auth";

declare global {
  namespace Express {
    interface User extends AuthUser {}
    interface Request {
      isAuthenticated(): this is AuthedRequest;
      user?: User | undefined;
    }
    interface AuthedRequest extends Request {
      user: User;
    }
  }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  req.isAuthenticated = function (this: Request) {
    return this.user != null;
  } as Request["isAuthenticated"];

  const sid = getSessionId(req);
  if (!sid) {
    next();
    return;
  }

  const session = await getSession(sid);
  if (!session?.user?.id) {
    await clearSession(res, sid);
    next();
    return;
  }

  req.user = { ...session.user, role: session.user.role ?? null, isAdmin: isAdminEmail(session.user.email) };
  next();
}

export const requireAuth: RequestHandler = (req, res, next) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required." });
    return;
  }
  next();
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign-in is required." });
    return;
  }
  if (!isAdminEmail(req.user.email)) {
    res.status(403).json({ error: "Administrator access is restricted." });
    return;
  }
  next();
};

export function requireRole(role: "client" | "technician"): RequestHandler {
  return async (req, res, next) => {
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: "Sign-in is required." });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({ error: `A ${role} account is required.` });
      return;
    }
    next();
  };
}
