import { v4 as uuidv4 } from "uuid";
import { db } from "../config/database";
import { Department } from "../types";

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

  async deleteDepartment(id: string, tenantId: string): Promise<void> {
    const client = await db.connect();
    try {
      await client.query("BEGIN");

      await client.query(
        "UPDATE employees SET department_id = NULL WHERE department_id = $1 AND tenant_id = $2",
        [id, tenantId]
      );
      // Deleting the row also removes its manager assignment
      await client.query(
        "DELETE FROM departments WHERE id = $1 AND tenant_id = $2",
        [id, tenantId]
      );

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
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
