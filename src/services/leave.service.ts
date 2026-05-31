import { v4 as uuidv4 } from "uuid";
import { db } from "../config/database";
import { LeaveRequest, LeaveBalance } from "../types";

export class LeaveService {
  async getBalance(employeeId: string, tenantId: string): Promise<LeaveBalance | null> {
    const year = new Date().getFullYear();
    const result = await db.query<LeaveBalance>(
      "SELECT * FROM leave_balances WHERE employee_id = $1 AND tenant_id = $2 AND year = $3",
      [employeeId, tenantId, year]
    );
    return result.rows[0] ?? null;
  }

  // BUG HRM-03: Classic read-check-write race condition.
  // Two concurrent leave requests both read the same balance, both pass the check,
  // both deduct — employee ends up with negative balance. No database-level lock.
  async requestLeave(
    employeeId: string,
    tenantId: string,
    leaveType: "ANNUAL" | "SICK" | "UNPAID",
    startDate: Date,
    endDate: Date,
    days: number
  ): Promise<LeaveRequest> {
    const balance = await this.getBalance(employeeId, tenantId);

    if (leaveType === "ANNUAL") {
      const available = (balance?.annual_total ?? 0) - (balance?.annual_used ?? 0);
      if (available < days) {
        throw new Error(`Insufficient annual leave balance. Available: ${available}, requested: ${days}`);
      }
    } else if (leaveType === "SICK") {
      const available = (balance?.sick_total ?? 0) - (balance?.sick_used ?? 0);
      if (available < days) {
        throw new Error(`Insufficient sick leave balance. Available: ${available}, requested: ${days}`);
      }
    }

    // No lock acquired — another request can pass the check above simultaneously
    const result = await db.query<LeaveRequest>(
      `INSERT INTO leave_requests
        (id, tenant_id, employee_id, leave_type, start_date, end_date, days, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'PENDING')
       RETURNING *`,
      [uuidv4(), tenantId, employeeId, leaveType, startDate, endDate, days]
    );

    if (leaveType === "ANNUAL") {
      await db.query(
        "UPDATE leave_balances SET annual_used = annual_used + $1 WHERE employee_id = $2 AND tenant_id = $3 AND year = $4",
        [days, employeeId, tenantId, new Date().getFullYear()]
      );
    } else if (leaveType === "SICK") {
      await db.query(
        "UPDATE leave_balances SET sick_used = sick_used + $1 WHERE employee_id = $2 AND tenant_id = $3 AND year = $4",
        [days, employeeId, tenantId, new Date().getFullYear()]
      );
    }

    return result.rows[0];
  }

  // BUG HRM-06: Uses new Date() (local server time) to determine year-end expiry.
  // On servers set to UTC+0 this is fine. On servers in UTC+5 or UTC+8 the cutoff
  // shifts — employees in Pakistan or Singapore lose their leave allowance hours
  // before midnight on December 31 in their local timezone.
  getLeaveYearExpiry(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), 11, 31, 23, 59, 59); // Dec 31 local time
  }

  async approveLeave(leaveId: string, tenantId: string): Promise<LeaveRequest | null> {
    const result = await db.query<LeaveRequest>(
      "UPDATE leave_requests SET status = 'APPROVED' WHERE id = $1 AND tenant_id = $2 RETURNING *",
      [leaveId, tenantId]
    );
    return result.rows[0] ?? null;
  }

  async rejectLeave(leaveId: string, tenantId: string): Promise<LeaveRequest | null> {
    const result = await db.query<LeaveRequest>(
      "UPDATE leave_requests SET status = 'REJECTED' WHERE id = $1 AND tenant_id = $2 RETURNING *",
      [leaveId, tenantId]
    );
    return result.rows[0] ?? null;
  }

  async getLeaveRequests(tenantId: string, employeeId?: string): Promise<LeaveRequest[]> {
    if (employeeId) {
      const result = await db.query<LeaveRequest>(
        "SELECT * FROM leave_requests WHERE tenant_id = $1 AND employee_id = $2 ORDER BY created_at DESC",
        [tenantId, employeeId]
      );
      return result.rows;
    }
    const result = await db.query<LeaveRequest>(
      "SELECT * FROM leave_requests WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 200",
      [tenantId]
    );
    return result.rows;
  }
}
