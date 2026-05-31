import { v4 as uuidv4 } from "uuid";
import { db } from "../config/database";
import { cache } from "../utils/cache";
import { EmployeeRepository } from "../repositories/employee.repository";
import { Employee, Department } from "../types";

const repo = new EmployeeRepository();

export class EmployeeService {
  // BUG HRM-01: N+1 query. Fetches all employees then issues one SELECT per employee
  // to load their department. For a company with 500 employees this fires 501 queries.
  // Performance degrades linearly — a 1,000-employee company takes ~10 seconds to load.
  async getEmployeesWithDepartment(tenantId: string): Promise<(Employee & { department: Department | null })[]> {
    const employees = await repo.findAllByTenant(tenantId);

    const result = [];
    for (const emp of employees) {
      let department: Department | null = null;
      if (emp.department_id) {
        const deptResult = await db.query<Department>(
          "SELECT * FROM departments WHERE id = $1",
          [emp.department_id]
        );
        department = deptResult.rows[0] ?? null;
      }
      result.push({ ...emp, department });
    }
    return result;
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
