import { EventEmitter } from "events";
import { Employee } from "../types";

// BUG HRM-04: sendPayrollNotifications() is called once per payroll batch.
// Each call registers a new 'payrollProcessed' listener per employee WITHOUT
// ever removing it. After 10 batches of 50 employees, there are 500 listeners
// attached. Node.js emits a MaxListenersExceededWarning at 11, then performance
// degrades as every emit iterates hundreds of stale closures.
export class NotificationService extends EventEmitter {
  async sendPayrollNotifications(employees: Employee[]): Promise<void> {
    for (const emp of employees) {
      this.on("payrollProcessed", async (data: { month: number; year: number }) => {
        await this.sendEmail(emp.email, {
          subject: `Your payslip for ${data.month}/${data.year} is ready`,
          body: `Hi ${emp.first_name}, your payslip has been processed.`,
        });
      });
    }
    this.emit("payrollProcessed", {
      month: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
    });
  }

  async sendLeaveApprovedNotification(employeeEmail: string, days: number): Promise<void> {
    await this.sendEmail(employeeEmail, {
      subject: "Leave request approved",
      body: `Your leave request for ${days} day(s) has been approved.`,
    });
  }

  async sendLeaveRejectedNotification(employeeEmail: string): Promise<void> {
    await this.sendEmail(employeeEmail, {
      subject: "Leave request rejected",
      body: "Your leave request has been rejected. Please contact HR for more details.",
    });
  }

  private async sendEmail(to: string, message: { subject: string; body: string }): Promise<void> {
    // In production this would call an email provider (SES, SendGrid, etc.)
    console.log(`[email] To: ${to} | Subject: ${message.subject}`);
  }
}

export const notificationService = new NotificationService();
