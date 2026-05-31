import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

// BUG HRM-02: Verifies JWT signature but never checks if token is blacklisted in Redis.
// After logout, the token remains valid until expiry — any request with the old token
// still passes this middleware for up to 8 hours.
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing authorization header" });
    return;
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET ?? "secret") as {
      userId: string;
      tenantId: string;
      role: string;
    };
    (req as any).user = payload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as any).user;
    if (!user || !roles.includes(user.role)) {
      res.status(403).json({ error: "Insufficient permissions" });
      return;
    }
    next();
  };
}
