import { v4 as uuidv4 } from "uuid";
import { db } from "../config/database";
import { cache } from "../utils/cache";
import { EmployeeRepository } from "../repositories/employee.repository";
import { Employee, Department } from "../types";

const repo = new EmployeeRepository();

export class EmployeeService {
  async getEmployeesWithDepartment(tenantId: string): Promise<(Employee & { department: Department | null })[]> {
    // Department columns are aliased because id, tenant_id and created_at exist on both tables.
    const result = await db.query<
      Employee & {
        dept_id: string | null;
        dept_tenant_id: string;
        dept_name: string;
        dept_manager_id: string | null;
        dept_created_at: Date;
      }
    >(
      `SELECT e.*,
              d.id         AS dept_id,
              d.tenant_id  AS dept_tenant_id,
              d.name       AS dept_name,
              d.manager_id AS dept_manager_id,
              d.created_at AS dept_created_at
       FROM employees e
       LEFT JOIN departments d
         ON d.id = e.department_id AND d.tenant_id = e.tenant_id
       WHERE e.tenant_id = $1 AND e.status != 'TERMINATED'
       ORDER BY e.last_name`,
      [tenantId]
    );

    return result.rows.map(
      ({ dept_id, dept_tenant_id, dept_name, dept_manager_id, dept_created_at, ...employee }) => ({
        ...employee,
        department: dept_id
          ? {
              id: dept_id,
              tenant_id: dept_tenant_id,
              name: dept_name,
              manager_id: dept_manager_id,
              created_at: dept_created_at,
            }
          : null,
      })
    );
  }

  async getEmployee(id: string, tenantId: string): Promise<Employee | null> {
    const cached = await cache.get<Employee>(`employee:${tenantId}:${id}`);
    if (cached) return cached;

    const employee = await repo.findById(id, tenantId);
    if (employee) await cache.set(`employee:${tenantId}:${id}`, employee);
    return employee;
  }

  // BUG HRM-07: Object.assign merges the user-supplied `updates` payload directly
  // onto the employee object without filtering keys. An attacker can send
  // { "__proto__": { "isAdmin": true } } or inject tenant_id to escalate privileges.
  async updateEmployee(
    id: string,
    tenantId: string,
    updates: Record<string, unknown>
  ): Promise<Employee | null> {
    const employee = await repo.findById(id, tenantId);
    if (!employee) return null;

    Object.assign(employee, updates);

    await repo.update(id, tenantId, employee);
    await cache.del(`employee:${tenantId}:${id}`);
    return employee;
  }

  async createEmployee(
    tenantId: string,
    data: Omit<Employee, "id" | "tenant_id" | "created_at" | "updated_at">
  ): Promise<Employee> {
    const employee = await repo.create({
      id: uuidv4(),
      tenant_id: tenantId,
      ...data,
    });
    return employee;
  }

  async terminateEmployee(id: string, tenantId: string): Promise<Employee | null> {
    const updated = await repo.update(id, tenantId, { status: "TERMINATED" });
    if (updated) await cache.del(`employee:${tenantId}:${id}`);
    return updated;
  }

  async searchEmployees(tenantId: string, query: string): Promise<Employee[]> {
    const result = await db.query<Employee>(
      `SELECT * FROM employees
       WHERE tenant_id = $1
         AND status != 'TERMINATED'
         AND (
           first_name ILIKE $2
           OR last_name ILIKE $2
           OR email ILIKE $2
           OR job_title ILIKE $2
         )
       ORDER BY last_name LIMIT 50`,
      [tenantId, `%${query}%`]
    );
    return result.rows;
  }
}
