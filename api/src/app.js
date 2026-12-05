// api/src/app.js (complete revised file with platform-admin-routes.js wired)
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit, guardPromptInjection } from "./middleware/security-middleware.js";
import orgRoutes from "./routes/org-routes.js";
import procurementRoutes from "./routes/procurement-routes.js";
import communicationRoutes from "./routes/communication-routes.js";
import aiProcurementRoutes from "./routes/ai-procurement-routes.js";
import commercialRoutes from "./routes/commercial-routes.js";
import platformAdminRoutes from "./routes/platform-admin-routes.js";
import supplierDiscoveryRoutes from "./routes/supplier-discovery-routes.js";

const app = express();
const port = Number(process.env.PORT || 4000);
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:4173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const isLocalDevelopmentOrigin = (origin) => {
  if (process.env.NODE_ENV === "production") return false;
  try {
    const url = new URL(origin);
    return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]", "::1"].includes(url.hostname);
  } catch (_) {
    return false;
  }
};

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.includes(origin) || isLocalDevelopmentOrigin(origin)) return cb(null, true);
      return cb(new Error("Origin not allowed by CORS"));
    },
    credentials: true
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(rateLimit({ windowMs: 60_000, maxRequests: 120 }));
app.use(guardPromptInjection);

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "ironcrest-global-api",
    timestamp: new Date().toISOString()
  });
});

app.use("/api/v1/organizations", orgRoutes);
app.use("/api/v1/procurement", procurementRoutes);
app.use("/api/v1/supplier-discovery", rateLimit({ windowMs: 60_000, maxRequests: 10 }), supplierDiscoveryRoutes);
app.use("/api/v1/communication", communicationRoutes);
app.use("/api/v1/ai", rateLimit({ windowMs: 60_000, maxRequests: 30 }), aiProcurementRoutes);
app.use("/api/v1/commercial", commercialRoutes);
app.use("/api/v1/platform-admin", platformAdminRoutes);

app.use((err, _req, res, _next) => {
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

app.listen(port, () => {
  console.log(`IRONCREST GLOBAL API listening on http://localhost:${port}`);
});
