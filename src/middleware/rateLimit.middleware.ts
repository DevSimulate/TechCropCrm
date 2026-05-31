import { Request, Response, NextFunction } from "express";
import { redis } from "../config/redis";

const WINDOW_SECONDS = 60;
const MAX_REQUESTS = 100;

// BUG HRM-14: Uses X-Forwarded-For as the rate limit key without validation.
// An attacker can set X-Forwarded-For: <random-ip> on every request to get
// a fresh rate limit window each time, completely bypassing the limiter.
function getRateLimitKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"] as string | undefined;
  const ip = forwarded ? forwarded.split(",")[0].trim() : req.socket.remoteAddress;
  return `rate:${ip}`;
}

export async function rateLimit(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const key = getRateLimitKey(req);
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, WINDOW_SECONDS);
    }
    if (count > MAX_REQUESTS) {
      res.status(429).json({ error: "Too many requests" });
      return;
    }
    next();
  } catch {
    next();
  }
}
