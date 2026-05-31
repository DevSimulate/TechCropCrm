import { v4 as uuidv4 } from "uuid";
import { db } from "../config/database";
import { Department } from "../types";
import { EmployeeRepository } from "../repositories/employee.repository";

const empRepo = new EmployeeRepository();

export class DepartmentService {
  async getDepartments(tenantId: string): Promise<Department[]> {
    const result = await db.query<Department>(
      "SELECT * FROM departments WHERE tenant_id = $1 ORDER BY name",
      [tenantId]
    );
    return result.rows;
  }

  async getDepartment(id: string, tenantId: string): Promise<Department | null> {
    const result = await db.query<Department>(
      "SELECT * FROM departments WHERE id = $1 AND tenant_id = $2",
      [id, tenantId]
    );
    return result.rows[0] ?? null;
  }

  async createDepartment(tenantId: string, name: string, managerId?: string): Promise<Department> {
    const result = await db.query<Department>(
      "INSERT INTO departments (id, tenant_id, name, manager_id) VALUES ($1,$2,$3,$4) RETURNING *",
      [uuidv4(), tenantId, name, managerId ?? null]
    );
    return result.rows[0];
  }

  // BUG HRM-15: Deletes the department row but never updates employees who belong to it.
  // After deletion, those employees still have department_id = <deleted-id>.
  // Any JOIN between employees and departments returns no department for those employees.
  // Payroll reports, headcount stats, and org charts silently omit these employees.
  async deleteDepartment(id: string, tenantId: string): Promise<void> {
    const count = await empRepo.countByDepartment(id, tenantId);
    if (count > 0) {
      // Warns but still deletes — employees are left with a dangling FK
      console.warn(
        `[departments] Deleting department ${id} which still has ${count} active employee(s).`
      );
    }
    await db.query(
      "DELETE FROM departments WHERE id = $1 AND tenant_id = $2",
      [id, tenantId]
    );
    // Missing: UPDATE employees SET department_id = NULL WHERE department_id = $1
  }

  async updateDepartment(
    id: string,
    tenantId: string,
    updates: Partial<Pick<Department, "name" | "manager_id">>
  ): Promise<Department | null> {
    const result = await db.query<Department>(
      "UPDATE departments SET name = COALESCE($3, name), manager_id = COALESCE($4, manager_id) WHERE id = $1 AND tenant_id = $2 RETURNING *",
      [id, tenantId, updates.name ?? null, updates.manager_id ?? null]
    );
    return result.rows[0] ?? null;
  }
}
