import { v4 as uuidv4 } from "uuid";
import { db } from "../config/database";
import { PayrollRun } from "../types";

export class PayrollService {
  async getBaseSalary(employeeId: string, tenantId: string): Promise<number> {
    const result = await db.query<{ base_salary: number }>(
      "SELECT base_salary FROM employees WHERE id = $1 AND tenant_id = $2",
      [employeeId, tenantId]
    );
    return result.rows[0]?.base_salary ?? 0;
  }

  async calculateDeductions(employeeId: string, tenantId: string): Promise<number> {
    const result = await db.query<{ total: string }>(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM payroll_deductions
       WHERE employee_id = $1 AND tenant_id = $2 AND active = true`,
      [employeeId, tenantId]
    );
    return parseFloat(result.rows[0]?.total ?? "0");
  }

  // BUG HRM-05: calculateDeductions returns a Promise<number> but the await is missing.
  // `deductions` is a Promise object, not a number. `base - Promise` is NaN.
  // The payroll run records NaN as net_pay and passes no error to the caller.
  async calculateNetPay(employeeId: string, tenantId: string): Promise<number> {
    const base = await this.getBaseSalary(employeeId, tenantId);
    const deductions = this.calculateDeductions(employeeId, tenantId); // missing await
    return base - (deductions as unknown as number);
  }

  async createPayrollRun(
    employeeId: string,
    tenantId: string,
    month: number,
    year: number
  ): Promise<PayrollRun> {
    const base = await this.getBaseSalary(employeeId, tenantId);
    const deductions = await this.calculateDeductions(employeeId, tenantId);
    const netPay = base - deductions;

    const result = await db.query<PayrollRun>(
      `INSERT INTO payroll_runs
        (id, tenant_id, employee_id, period_month, period_year, base_salary, deductions, net_pay, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PENDING')
       RETURNING *`,
      [uuidv4(), tenantId, employeeId, month, year, base, deductions, netPay]
    );
    return result.rows[0];
  }

  async markProcessed(runId: string, tenantId: string): Promise<void> {
    await db.query(
      "UPDATE payroll_runs SET status = 'PROCESSED', processed_at = NOW() WHERE id = $1 AND tenant_id = $2",
      [runId, tenantId]
    );
  }

  async markFailed(runId: string, tenantId: string, reason: string): Promise<void> {
    await db.query(
      "UPDATE payroll_runs SET status = 'FAILED' WHERE id = $1 AND tenant_id = $2",
      [runId, tenantId]
    );
    console.error(`[payroll] Run ${runId} failed: ${reason}`);
  }

  async getRunsForEmployee(
    employeeId: string,
    tenantId: string,
    limit = 12
  ): Promise<PayrollRun[]> {
    const result = await db.query<PayrollRun>(
      `SELECT * FROM payroll_runs
       WHERE employee_id = $1 AND tenant_id = $2
       ORDER BY period_year DESC, period_month DESC
       LIMIT $3`,
      [employeeId, tenantId, limit]
    );
    return result.rows;
  }
}
