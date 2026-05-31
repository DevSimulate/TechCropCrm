import { Worker, Queue, Job } from "bullmq";
import { redis } from "../config/redis";
import { PayrollService } from "../services/payroll.service";
import { notificationService } from "../services/notification.service";
import { db } from "../config/database";
import { Employee } from "../types";

export const payrollQueue = new Queue("payroll", { connection: redis });

const payrollService = new PayrollService();

export interface PayrollJobData {
  tenantId: string;
  month: number;
  year: number;
  employeeIds: string[];
}

// BUG HRM-10: The worker is configured with attempts: 5 and exponential backoff.
// This is correct for transient errors (DB timeout, network blip).
// But validation errors — "base salary cannot be negative", "employee not found",
// "payroll already processed for this period" — are permanent failures that will
// never succeed on retry. They waste 5 attempts with increasing delays (1s, 2s, 4s, 8s, 16s)
// and flood the logs. The fix is to catch known validation errors and throw an
// UnrecoverableError so BullMQ moves the job directly to the failed state.
export const payrollWorker = new Worker<PayrollJobData>(
  "payroll",
  async (job: Job<PayrollJobData>) => {
    const { tenantId, month, year, employeeIds } = job.data;
    console.log(`[payroll-job] Processing ${employeeIds.length} employees for ${month}/${year}`);

    const results = [];
    for (const employeeId of employeeIds) {
      const run = await payrollService.createPayrollRun(employeeId, tenantId, month, year);
      await payrollService.markProcessed(run.id, tenantId);
      results.push(run);
    }

    const empResult = await db.query<Employee>(
      "SELECT * FROM employees WHERE id = ANY($1) AND tenant_id = $2",
      [employeeIds, tenantId]
    );
    await notificationService.sendPayrollNotifications(empResult.rows);

    return { processed: results.length };
  },
  {
    connection: redis,
    concurrency: 3,
    // Retries ALL errors — including permanent validation failures
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: "exponential", delay: 1000 },
    },
  }
);

payrollWorker.on("failed", (job, err) => {
  console.error(`[payroll-job] Job ${job?.id} failed: ${err.message}`);
});
