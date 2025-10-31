// src/services/auth-service.js
import express from "express";
import jwt from "jsonwebtoken";
import client from "prom-client";
import { setupSwagger } from "../config/swagger.js"; // adjust path

// ──────────────────────────────────────────────
// 1. Setup & Initialization
// ──────────────────────────────────────────────
const app = express();
setupSwagger(app, "Auth Service");
const port = process.env.PORT || 4002;
const JWT_SECRET = process.env.JWT_SECRET || "supersecret123";

app.use(express.json());

// ──────────────────────────────────────────────
// 2. Observability (Metrics + Request Tracking)
// ──────────────────────────────────────────────

// Prometheus default metrics (CPU, memory, event loop, etc.)
client.collectDefaultMetrics();

const requestCount = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
});

// Count every request completion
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
// 3. Tracing Middleware (Request ID + Logs)
// ──────────────────────────────────────────────
app.use((req, res, next) => {
  const requestId = req.headers["x-request-id"] || `${Date.now()}-${Math.random()}`;
  req.context = { requestId };
  res.setHeader("x-request-id", requestId);
  console.log(`[trace:${requestId}] ${req.method} ${req.originalUrl}`);
  next();
});

// ──────────────────────────────────────────────
// 4. Authentication Endpoints
// ──────────────────────────────────────────────

// 🟢 Login (issue JWT)
/**
 * @openapi
 * /auth/login:
 *   post:
 *     summary: User login
 *     description: Returns a JWT token for valid users
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               username:
 *                 type: string
 *     responses:
 *       200:
 *         description: JWT issued successfully
 *       400:
 *         description: Missing username
 */
app.post("/login", (req, res) => {
  const { username } = req.body || {};
  if (!username) {
    return res.status(400).json({ error: "username required" });
  }

  const token = jwt.sign({ id: 1, username }, JWT_SECRET, { expiresIn: "1h" });
  res.json({ token });
});

// 🟣 Authenticated user info
/**
 * @openapi
 * /auth/me:
 *   get:
 *     summary: Get authenticated user details
 *     description: Returns decoded user info from the JWT token in Authorization header.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Authenticated user data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 1
 *                     username:
 *                       type: string
 *                       example: johndoe
 *       401:
 *         description: Invalid or expired token
 */
app.get("/me", (req, res) => {
  const auth = req.headers.authorization || "";
  const token = auth.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    res.json({ user: decoded });
  } catch (err) {
    res.status(401).json({ error: "Invalid or expired token" });
  }
});

// ──────────────────────────────────────────────
// 5. Health & Metrics Endpoints
// ──────────────────────────────────────────────
/**
 * @openapi
 * /auth/health:
 *   get:
 *     summary: Auth service health check
 *     description: Returns basic health info for the authentication service.
 *     responses:
 *       200:
 *         description: Service is healthy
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
 *                   example: auth-service
 *                 timestamp:
 *                   type: number
 *                   example: 1730280000000
 */
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "auth-service",
    timestamp: Date.now(),
  });
});

/**
 * @openapi
 * /auth/metrics:
 *   get:
 *     summary: Prometheus metrics for Auth Service
 *     description: Exposes Prometheus-compatible metrics for system monitoring.
 *     responses:
 *       200:
 *         description: Metrics in Prometheus format
 *         content:
 *           text/plain:
 *             schema:
 *               type: string
 */
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", client.register.contentType);
  res.end(await client.register.metrics());
});

// ──────────────────────────────────────────────
// 6. Server Startup
// ──────────────────────────────────────────────
app.listen(port, () => console.log(`🚀 Auth Service running on port ${port}`));
