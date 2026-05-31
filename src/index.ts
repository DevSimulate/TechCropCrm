import dotenv from "dotenv";
dotenv.config();

import { app } from "./app";
import { db } from "./config/database";
import { redis } from "./config/redis";

const PORT = parseInt(process.env.PORT ?? "3000", 10);

async function start(): Promise<void> {
  await redis.connect();
  console.log("[redis] Connected");

  await db.query("SELECT 1");
  console.log("[db] Connected");

  app.listen(PORT, () => {
    console.log(`[server] TechCorp HRM running on http://localhost:${PORT}`);
    console.log(`[server] Environment: ${process.env.NODE_ENV ?? "development"}`);
  });
}

start().catch((err) => {
  console.error("[startup] Fatal error:", err);
  process.exit(1);
});
