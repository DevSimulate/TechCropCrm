import { Router, Request, Response } from "express";
import { LeaveService } from "../services/leave.service";
import { requireAuth, requireRole } from "../middleware/auth.middleware";

const router = Router();
const service = new LeaveService();

router.use(requireAuth);

router.get("/balance/:employeeId", async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const balance = await service.getBalance(req.params.employeeId, tenantId);
    res.json({ data: balance });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/request", async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  const { employeeId, leaveType, startDate, endDate, days } = req.body;
  try {
    const leave = await service.requestLeave(
      employeeId, tenantId, leaveType,
      new Date(startDate), new Date(endDate), days
    );
    res.status(201).json({ data: leave });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.get("/", requireRole("ADMIN", "HR"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  const employeeId = req.query["employeeId"] as string | undefined;
  try {
    const requests = await service.getLeaveRequests(tenantId, employeeId);
    res.json({ data: requests });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.patch("/:id/approve", requireRole("ADMIN", "HR"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const leave = await service.approveLeave(req.params.id, tenantId);
    if (!leave) { res.status(404).json({ error: "Leave request not found" }); return; }
    res.json({ data: leave });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.patch("/:id/reject", requireRole("ADMIN", "HR"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const leave = await service.rejectLeave(req.params.id, tenantId);
    if (!leave) { res.status(404).json({ error: "Leave request not found" }); return; }
    res.json({ data: leave });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
