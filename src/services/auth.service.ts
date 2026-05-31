import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { db } from "../config/database";
import { redis } from "../config/redis";
import { User, PasswordReset } from "../types";

export class AuthService {
  async findUserByEmail(email: string, tenantId: string): Promise<User | null> {
    const result = await db.query<User>(
      "SELECT * FROM users WHERE email = $1 AND tenant_id = $2",
      [email, tenantId]
    );
    return result.rows[0] ?? null;
  }

  async login(
    email: string,
    password: string,
    tenantId: string
  ): Promise<{ token: string; user: Omit<User, "password_hash"> }> {
    const user = await this.findUserByEmail(email, tenantId);
    if (!user) throw new Error("Invalid credentials");

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw new Error("Invalid credentials");

    const token = jwt.sign(
      { userId: user.id, tenantId: user.tenant_id, role: user.role },
      process.env.JWT_SECRET ?? "secret",
      { expiresIn: process.env.JWT_EXPIRES_IN ?? "8h" }
    );

    const { password_hash, ...safeUser } = user;
    return { token, user: safeUser };
  }

  // BUG HRM-02 (service side): logout() adds to Redis blacklist only here,
  // but auth.middleware.ts never checks the blacklist. So even after calling
  // this function, the token continues to work until its natural expiry.
  async logout(token: string): Promise<void> {
    try {
      const payload = jwt.decode(token) as { exp?: number } | null;
      const ttl = payload?.exp ? payload.exp - Math.floor(Date.now() / 1000) : 28800;
      if (ttl > 0) {
        await redis.setex(`blacklist:${token}`, ttl, "1");
      }
    } catch {
      // silently ignore decode errors
    }
  }

  async requestPasswordReset(email: string, tenantId: string): Promise<string> {
    const user = await this.findUserByEmail(email, tenantId);
    if (!user) throw new Error("User not found");

    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db.query(
      "INSERT INTO password_resets (id, user_id, token, expires_at) VALUES ($1, $2, $3, $4)",
      [uuidv4(), user.id, token, expiresAt]
    );

    return token;
  }

  // BUG HRM-11: Resets the password but never deletes or invalidates the reset token.
  // The same token can be used multiple times to change the password repeatedly,
  // or an attacker who intercepts the reset link can use it after the legitimate user already did.
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const result = await db.query<PasswordReset>(
      "SELECT * FROM password_resets WHERE token = $1 AND expires_at > NOW()",
      [token]
    );
    const reset = result.rows[0];
    if (!reset) throw new Error("Invalid or expired reset token");

    const hash = await bcrypt.hash(newPassword, parseInt(process.env.BCRYPT_ROUNDS ?? "12", 10));
    await db.query("UPDATE users SET password_hash = $1 WHERE id = $2", [hash, reset.user_id]);

    // Missing: DELETE FROM password_resets WHERE token = $1
  }

  async createUser(
    tenantId: string,
    email: string,
    password: string,
    role: "ADMIN" | "HR" | "EMPLOYEE"
  ): Promise<User> {
    const hash = await bcrypt.hash(password, parseInt(process.env.BCRYPT_ROUNDS ?? "12", 10));
    const result = await db.query<User>(
      "INSERT INTO users (id, tenant_id, email, password_hash, role) VALUES ($1,$2,$3,$4,$5) RETURNING *",
      [uuidv4(), tenantId, email, hash, role]
    );
    return result.rows[0];
  }
}
