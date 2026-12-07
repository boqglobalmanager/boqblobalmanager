// Express application shared by the local Node server and Cloudflare Worker.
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
// A small JSON parser avoids Express body-parser's Node stream dependencies,
// which are not available in the Cloudflare Workers runtime.
app.use((req, res, next) => {
  if (!/\bapplication\/json\b/i.test(req.headers["content-type"] || "")) return next();
  let body = "";
  let size = 0;
  req.setEncoding("utf8");
  req.on("data", (chunk) => {
    size += Buffer.byteLength(chunk, "utf8");
    if (size > 2 * 1024 * 1024) {
      res.status(413).json({ error: "Request body exceeds the 2 MB limit" });
      req.destroy();
      return;
    }
    body += chunk;
  });
  req.on("end", () => {
    try {
      req.body = body ? JSON.parse(body) : {};
      next();
    } catch (_) {
      res.status(400).json({ error: "Request body must contain valid JSON" });
    }
  });
  req.on("error", next);
});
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

export default app;
