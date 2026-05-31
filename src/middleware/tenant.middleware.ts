import { Request, Response, NextFunction } from "express";

export function extractTenant(req: Request, _res: Response, next: NextFunction): void {
  const user = (req as any).user;
  if (user?.tenantId) {
    (req as any).tenantId = user.tenantId;
  }
  next();
}
