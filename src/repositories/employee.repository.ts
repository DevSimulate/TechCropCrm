import { db } from "../config/database";
import { Employee } from "../types";

export class EmployeeRepository {
  async findById(id: string, tenantId: string): Promise<Employee | null> {
    const result = await db.query<Employee>(
      "SELECT * FROM employees WHERE id = $1 AND tenant_id = $2",
      [id, tenantId]
    );
    return result.rows[0] ?? null;
  }

  // BUG HRM-09: Missing tenant_id filter. Any tenant can look up an employee
  // by email across the entire table. Used in login flow — returns another
  // tenant's user record if emails collide across tenants.
  async findByEmail(email: string): Promise<Employee | null> {
    const result = await db.query<Employee>(
      "SELECT * FROM employees WHERE email = $1",
      [email]
    );
    return result.rows[0] ?? null;
  }

  async findAllByTenant(tenantId: string): Promise<Employee[]> {
    const result = await db.query<Employee>(
      "SELECT * FROM employees WHERE tenant_id = $1 AND status != $2 ORDER BY last_name",
      [tenantId, "TERMINATED"]
    );
    return result.rows;
  }

  async create(data: Omit<Employee, "created_at" | "updated_at">): Promise<Employee> {
    const result = await db.query<Employee>(
      `INSERT INTO employees
        (id, tenant_id, first_name, last_name, email, department_id, job_title, base_salary, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        data.id, data.tenant_id, data.first_name, data.last_name,
        data.email, data.department_id, data.job_title, data.base_salary, data.status,
      ]
    );
    return result.rows[0];
  }

  async update(id: string, tenantId: string, fields: Partial<Employee>): Promise<Employee | null> {
    const keys = Object.keys(fields).filter(
      (k) => !["id", "tenant_id", "created_at"].includes(k)
    );
    if (keys.length === 0) return this.findById(id, tenantId);

    const setClauses = keys.map((k, i) => `${k} = $${i + 3}`).join(", ");
    const values = keys.map((k) => (fields as any)[k]);

    const result = await db.query<Employee>(
      `UPDATE employees SET ${setClauses}, updated_at = NOW()
       WHERE id = $1 AND tenant_id = $2 RETURNING *`,
      [id, tenantId, ...values]
    );
    return result.rows[0] ?? null;
  }

  async countByDepartment(departmentId: string, tenantId: string): Promise<number> {
    const result = await db.query<{ count: string }>(
      "SELECT COUNT(*) as count FROM employees WHERE department_id = $1 AND tenant_id = $2 AND status = 'ACTIVE'",
      [departmentId, tenantId]
    );
    return parseInt(result.rows[0].count, 10);
  }
}
