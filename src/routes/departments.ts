import { Router, Request, Response } from "express";
import { DepartmentService } from "../services/department.service";
import { requireAuth, requireRole } from "../middleware/auth.middleware";

const router = Router();
const service = new DepartmentService();

router.use(requireAuth);

router.get("/", async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const departments = await service.getDepartments(tenantId);
    res.json({ data: departments });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/", requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const dept = await service.createDepartment(tenantId, req.body.name, req.body.managerId);
    res.status(201).json({ data: dept });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.patch("/:id", requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const dept = await service.updateDepartment(req.params.id, tenantId, req.body);
    if (!dept) { res.status(404).json({ error: "Department not found" }); return; }
    res.json({ data: dept });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.delete("/:id", requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    await service.deleteDepartment(req.params.id, tenantId);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
