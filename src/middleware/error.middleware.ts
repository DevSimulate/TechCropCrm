import { Request, Response, NextFunction } from "express";

// BUG HRM-13: Sends the full stack trace to the client in all environments.
// In production this leaks internal file paths, library versions, and logic details
// that help attackers map the application internals.
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error("[error]", err);
  res.status(500).json({
    error: err.message,
    stack: err.stack,
  });
}
