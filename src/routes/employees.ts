import { Router, Request, Response } from "express";
import { EmployeeService } from "../services/employee.service";
import { requireAuth, requireRole } from "../middleware/auth.middleware";

const router = Router();
const service = new EmployeeService();

router.use(requireAuth);

router.get("/", async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const employees = await service.getEmployeesWithDepartment(tenantId);
    res.json({ data: employees });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/search", async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  const query = req.query["q"] as string ?? "";
  try {
    const employees = await service.searchEmployees(tenantId, query);
    res.json({ data: employees });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const employee = await service.getEmployee(req.params.id, tenantId);
    if (!employee) { res.status(404).json({ error: "Employee not found" }); return; }
    res.json({ data: employee });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/", requireRole("ADMIN", "HR"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const employee = await service.createEmployee(tenantId, req.body);
    res.status(201).json({ data: employee });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.patch("/:id", requireRole("ADMIN", "HR"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const employee = await service.updateEmployee(req.params.id, tenantId, req.body);
    if (!employee) { res.status(404).json({ error: "Employee not found" }); return; }
    res.json({ data: employee });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.delete("/:id", requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const employee = await service.terminateEmployee(req.params.id, tenantId);
    if (!employee) { res.status(404).json({ error: "Employee not found" }); return; }
    res.json({ data: employee });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
