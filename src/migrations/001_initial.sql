CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS departments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   VARCHAR(64) NOT NULL,
  name        VARCHAR(256) NOT NULL,
  manager_id  UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_departments_tenant ON departments(tenant_id);

CREATE TABLE IF NOT EXISTS employees (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     VARCHAR(64) NOT NULL,
  first_name    VARCHAR(128) NOT NULL,
  last_name     VARCHAR(128) NOT NULL,
  email         VARCHAR(256) NOT NULL,
  department_id UUID REFERENCES departments(id),
  job_title     VARCHAR(256) NOT NULL DEFAULT '',
  base_salary   NUMERIC(12,2) NOT NULL DEFAULT 0,
  status        VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_employees_tenant ON employees(tenant_id);
CREATE INDEX IF NOT EXISTS idx_employees_email  ON employees(email);

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     VARCHAR(64) NOT NULL,
  email         VARCHAR(256) NOT NULL,
  password_hash VARCHAR(512) NOT NULL,
  role          VARCHAR(32) NOT NULL DEFAULT 'EMPLOYEE',
  employee_id   UUID REFERENCES employees(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_tenant ON users(email, tenant_id);

CREATE TABLE IF NOT EXISTS password_resets (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token      VARCHAR(256) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leave_balances (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    VARCHAR(64) NOT NULL,
  employee_id  UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  year         INT NOT NULL,
  annual_total INT NOT NULL DEFAULT 21,
  annual_used  INT NOT NULL DEFAULT 0,
  sick_total   INT NOT NULL DEFAULT 10,
  sick_used    INT NOT NULL DEFAULT 0,
  UNIQUE (employee_id, year)
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   VARCHAR(64) NOT NULL,
  employee_id UUID NOT NULL REFERENCES employees(id),
  leave_type  VARCHAR(32) NOT NULL,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  days        INT NOT NULL,
  status      VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_leave_employee ON leave_requests(employee_id);

CREATE TABLE IF NOT EXISTS payroll_runs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     VARCHAR(64) NOT NULL,
  employee_id   UUID NOT NULL REFERENCES employees(id),
  period_month  INT NOT NULL,
  period_year   INT NOT NULL,
  base_salary   NUMERIC(12,2) NOT NULL,
  deductions    NUMERIC(12,2) NOT NULL DEFAULT 0,
  net_pay       NUMERIC(12,2) NOT NULL,
  status        VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  processed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, period_month, period_year)
);

CREATE TABLE IF NOT EXISTS payroll_deductions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   VARCHAR(64) NOT NULL,
  employee_id UUID NOT NULL REFERENCES employees(id),
  description VARCHAR(256) NOT NULL,
  amount      NUMERIC(12,2) NOT NULL,
  active      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
