// src/gateway.js
import express from "express";
import dotenv from "dotenv";
import { createProxyMiddleware } from "http-proxy-middleware";
import pino from "pino";
import pinoHttp from "pino-http";
import axios from "axios";
import client from "prom-client";
import { setupSwagger } from "./config/swagger.js";
import { authMiddleware } from "./middleware/authMiddleware.js";

// ──────────────────────────────────────────────
// 1. Environment & Setup
// ──────────────────────────────────────────────
dotenv.config();

const app = express();
setupSwagger(app, "API Gateway");
const logger = pino({ level: process.env.LOG_LEVEL || "info" });
const port = process.env.PORT || 3000;

const SERVICES = {
  user: process.env.USER_SERVICE || "http://localhost:4001",
  auth: process.env.AUTH_SERVICE || "http://localhost:4002",
};

// ──────────────────────────────────────────────
// 2. Observability (Logging + Metrics)
// ──────────────────────────────────────────────
app.use(pinoHttp({ logger }));

// Prometheus default metrics + request counter
client.collectDefaultMetrics();
const requestCount = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
});

// Increment metrics after every response
app.use((req, res, next) => {
  res.on("finish", () => {
    requestCount.inc({
      method: req.method,
      route: req.path,
      status_code: res.statusCode,
    });
  });
  next();
});

// ──────────────────────────────────────────────
// 3. Correlation ID Middleware
// ──────────────────────────────────────────────
app.use((req, res, next) => {
  const requestId = req.headers["x-request-id"] || `${Date.now()}`;
  req.context = { requestId };
  res.setHeader("x-request-id", requestId);
  next();
});

// ──────────────────────────────────────────────
// 4. Proxy Configuration
// ──────────────────────────────────────────────
const createServiceProxy = (target, path) =>
  createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite: { [`^/${path}`]: `/${path}` },
    onProxyReq: (proxyReq, req) => {
      const rid = req.context?.requestId;
      if (rid) proxyReq.setHeader("x-request-id", rid);
    },
  });

app.use("/users", authMiddleware, createServiceProxy(SERVICES.user, "users"));
app.use("/auth", createServiceProxy(SERVICES.auth, "auth"));

// ──────────────────────────────────────────────
// 5. Health & Metrics Routes
// ──────────────────────────────────────────────

// Gateway health
/**
 * @openapi
 * /health:
 *   get:
 *     summary: Gateway health check
 *     description: Returns basic health information for the API Gateway.
 *     responses:
 *       200:
 *         description: Gateway is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 service:
 *                   type: string
 *                   example: api-gateway
 *                 timestamp:
 *                   type: number
 *                   example: 1730280000000
 */
app.get("/health", (req, res) =>
  res.json({ status: "ok", service: "api-gateway", timestamp: Date.now() })
);

// Aggregated system health
/**
 * @openapi
 * /system-health:
 *   get:
 *     summary: Checks health of gateway and connected services
 *     responses:
 *       200:
 *         description: Health info returned
 */
app.get("/system-health", async (req, res) => {
  try {
    const [user, auth] = await Promise.all([
      axios.get(`${SERVICES.user}/health`),
      axios.get(`${SERVICES.auth}/health`),
    ]);

    res.json({
      gateway: { status: "ok", timestamp: Date.now() },
      userService: user.data,
      authService: auth.data,
    });
  } catch (err) {
    res
      .status(500)
      .json({ error: "One or more services unhealthy", details: err.message });
  }
});

// Prometheus metrics
/**
 * @openapi
 * /metrics:
 *   get:
 *     summary: Prometheus metrics for API Gateway
 *     description: Exposes default and custom Prometheus metrics for monitoring and performance tracking.
 *     responses:
 *       200:
 *         description: Metrics in Prometheus text format
 *         content:
 *           text/plain:
 *             schema:
 *               type: string
 *               example: "# HELP http_requests_total Total number of HTTP requests"
 */
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", client.register.contentType);
  res.end(await client.register.metrics());
});

// ──────────────────────────────────────────────
// 6. Server Startup
// ──────────────────────────────────────────────
app.listen(port, () => logger.info(`🚀 API Gateway running on port ${port}`));
