import { Router, Request, Response } from "express";
import { PayrollService } from "../services/payroll.service";
import { PdfService } from "../services/pdf.service";
import { EmployeeRepository } from "../repositories/employee.repository";
import { payrollQueue } from "../jobs/payroll.job";
import { requireAuth, requireRole } from "../middleware/auth.middleware";

const router = Router();
const service = new PayrollService();
const pdfService = new PdfService();
const empRepo = new EmployeeRepository();

router.use(requireAuth);

router.get("/:employeeId/runs", async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const runs = await service.getRunsForEmployee(req.params.employeeId, tenantId);
    res.json({ data: runs });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/run", requireRole("ADMIN", "HR"), async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  const { month, year, employeeIds } = req.body;
  try {
    const job = await payrollQueue.add("process-payroll", { tenantId, month, year, employeeIds });
    res.status(202).json({ data: { jobId: job.id, message: "Payroll queued" } });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/:employeeId/payslip/:runId", async (req: Request, res: Response): Promise<void> => {
  const tenantId = (req as any).user.tenantId;
  try {
    const runs = await service.getRunsForEmployee(req.params.employeeId, tenantId);
    const run = runs.find((r) => r.id === req.params.runId);
    if (!run) { res.status(404).json({ error: "Payroll run not found" }); return; }

    const employee = await empRepo.findById(req.params.employeeId, tenantId);
    if (!employee) { res.status(404).json({ error: "Employee not found" }); return; }

    const pdf = pdfService.generatePayslip(run, employee);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=payslip-${run.period_month}-${run.period_year}.pdf`);
    res.send(pdf);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
