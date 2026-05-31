import { Router, Request, Response } from "express";
import { AuthService } from "../services/auth.service";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();
const service = new AuthService();

router.post("/login", async (req: Request, res: Response): Promise<void> => {
  const { email, password, tenantId } = req.body;
  try {
    const result = await service.login(email, password, tenantId);
    res.json({ data: result });
  } catch (err) {
    res.status(401).json({ error: (err as Error).message });
  }
});

router.post("/logout", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const token = req.headers.authorization?.slice(7) ?? "";
  await service.logout(token);
  res.json({ message: "Logged out" });
});

router.post("/forgot-password", async (req: Request, res: Response): Promise<void> => {
  const { email, tenantId } = req.body;
  try {
    const token = await service.requestPasswordReset(email, tenantId);
    // In production: send token via email, not in response
    res.json({ message: "Reset email sent", token });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.post("/reset-password", async (req: Request, res: Response): Promise<void> => {
  const { token, newPassword } = req.body;
  try {
    await service.resetPassword(token, newPassword);
    res.json({ message: "Password reset successfully" });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

export default router;
