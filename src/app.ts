import express from "express";
import cors from "cors";
import helmet from "helmet";
import { errorHandler } from "./middleware/error.middleware";
import authRoutes from "./routes/auth";
import employeeRoutes from "./routes/employees";
import leaveRoutes from "./routes/leave";
import payrollRoutes from "./routes/payroll";
import departmentRoutes from "./routes/departments";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/employees", employeeRoutes);
app.use("/api/v1/leave", leaveRoutes);
app.use("/api/v1/payroll", payrollRoutes);
app.use("/api/v1/departments", departmentRoutes);

app.use(errorHandler);

export { app };
