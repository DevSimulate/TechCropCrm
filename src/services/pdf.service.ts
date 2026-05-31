import PDFDocument from "pdfkit";
import { PayrollRun, Employee } from "../types";

// BUG HRM-12: generatePayslip() is synchronous and CPU-intensive.
// PDFKit's streaming API is async-capable but this implementation collects
// the entire buffer synchronously before returning. For a 200-employee payroll
// batch this blocks the Node.js event loop for several seconds — no other
// HTTP request can be handled during that time.
export class PdfService {
  generatePayslip(run: PayrollRun, employee: Employee): Buffer {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({ size: "A4", margin: 50 });

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));

    doc
      .fontSize(20)
      .text("TechCorp HRM — Payslip", { align: "center" })
      .moveDown();

    doc
      .fontSize(12)
      .text(`Employee: ${employee.first_name} ${employee.last_name}`)
      .text(`Email: ${employee.email}`)
      .text(`Job Title: ${employee.job_title}`)
      .moveDown();

    doc
      .text(`Pay Period: ${run.period_month}/${run.period_year}`)
      .text(`Base Salary: $${run.base_salary.toFixed(2)}`)
      .text(`Deductions: -$${run.deductions.toFixed(2)}`)
      .moveDown()
      .fontSize(14)
      .text(`Net Pay: $${run.net_pay.toFixed(2)}`, { underline: true });

    doc.end();

    // Blocks the event loop until PDF is fully assembled in memory
    return Buffer.concat(chunks);
  }
}
