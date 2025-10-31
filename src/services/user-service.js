// src/services/user-service.js
import express from "express";
import NodeCache from "node-cache";
import client from "prom-client";
import { setupSwagger } from "../config/swagger.js"; // adjust path

// ──────────────────────────────────────────────
// 1. Setup & Initialization
// ──────────────────────────────────────────────
const app = express();
setupSwagger(app, "User Service");
const port = process.env.PORT || 4001;
const cache = new NodeCache({ stdTTL: 30 }); // Cache valid for 30 seconds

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
// 4. Cache Middleware (GET only)
// ──────────────────────────────────────────────
app.use((req, res, next) => {
  // Skip cache for non-GET requests
  if (req.method !== "GET") return next();

  const key = req.originalUrl;
  const cachedData = cache.get(key);

  if (cachedData) {
    console.info(`🟢 Cache hit for ${key}`);
    return res.json(cachedData);
  }

  console.info(`🔵 Cache miss for ${key}`);
  res.originalJson = res.json.bind(res);
  res.json = (data) => {
    cache.set(key, data);
    res.originalJson(data);
  };

  next();
});

// ──────────────────────────────────────────────
// 5. Cache Invalidation (POST, PUT, DELETE)
// ──────────────────────────────────────────────
app.use((req, res, next) => {
  if (["POST", "PUT", "DELETE"].includes(req.method)) {
    cache.flushAll();
    console.warn("⚠️ Cache cleared due to data mutation");
  }
  next();
});

// ──────────────────────────────────────────────
// 6. User Routes
// ──────────────────────────────────────────────
/**
 * @openapi
 * /users:
 *   get:
 *     summary: Get all users
 *     description: Returns a list of users from the user service.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: A list of users
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: integer
 *                     example: 1
 *                   name:
 *                     type: string
 *                     example: Alice
 */
app.get("/", (req, res) => {
  res.json([
    { id: 1, name: "Alice" },
    { id: 2, name: "Bob" },
  ]);
});

/**
 * @openapi
 * /users/{id}:
 *   get:
 *     summary: Get user by ID
 *     description: Fetches a single user based on their ID.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: integer
 *         required: true
 *         description: Numeric ID of the user to get
 *     responses:
 *       200:
 *         description: User found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: integer
 *                   example: 1
 *                 name:
 *                   type: string
 *                   example: Alice
 *       404:
 *         description: User not found
 */
app.get("/:id", (req, res) => {
  const id = Number(req.params.id);
  res.json({ id, name: id === 1 ? "Alice" : "Bob" });
});

// ──────────────────────────────────────────────
// 7. Health & Metrics Endpoints
// ──────────────────────────────────────────────
/**
 * @openapi
 * /users/health:
 *   get:
 *     summary: User service health check
 *     description: Returns basic health info for the user service.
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
 *                   example: user-service
 *                 timestamp:
 *                   type: number
 *                   example: 1730280000000
 */
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "user-service",
    timestamp: Date.now(),
  });
});

/**
 * @openapi
 * /users/metrics:
 *   get:
 *     summary: Prometheus metrics for User Service
 *     description: Exposes performance metrics and counters for monitoring.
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
// 8. Server Startup
// ──────────────────────────────────────────────
app.listen(port, () => console.log(`🚀 User Service running on port ${port}`));
