export interface Employee {
  id: string;
  tenant_id: string;
  first_name: string;
  last_name: string;
  email: string;
  department_id: string | null;
  job_title: string;
  base_salary: number;
  status: "ACTIVE" | "INACTIVE" | "TERMINATED";
  created_at: Date;
  updated_at: Date;
}

export interface Department {
  id: string;
  tenant_id: string;
  name: string;
  manager_id: string | null;
  created_at: Date;
}

export interface LeaveRequest {
  id: string;
  tenant_id: string;
  employee_id: string;
  leave_type: "ANNUAL" | "SICK" | "UNPAID";
  start_date: Date;
  end_date: Date;
  days: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  created_at: Date;
}

export interface LeaveBalance {
  id: string;
  tenant_id: string;
  employee_id: string;
  year: number;
  annual_total: number;
  annual_used: number;
  sick_total: number;
  sick_used: number;
}

export interface PayrollRun {
  id: string;
  tenant_id: string;
  employee_id: string;
  period_month: number;
  period_year: number;
  base_salary: number;
  deductions: number;
  net_pay: number;
  status: "PENDING" | "PROCESSED" | "FAILED";
  processed_at: Date | null;
  created_at: Date;
}

export interface User {
  id: string;
  tenant_id: string;
  email: string;
  password_hash: string;
  role: "ADMIN" | "HR" | "EMPLOYEE";
  employee_id: string | null;
  created_at: Date;
}

export interface PasswordReset {
  id: string;
  user_id: string;
  token: string;
  expires_at: Date;
  created_at: Date;
}

export interface AuthenticatedRequest extends Express.Request {
  user: { userId: string; tenantId: string; role: string };
}
