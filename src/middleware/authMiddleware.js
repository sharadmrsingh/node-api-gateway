import jwt from "jsonwebtoken";

export function authMiddleware(req, res, next) {
  const apiKey = req.headers["x-api-key"];
  const authHeader = req.headers["authorization"];

  // 1️⃣ API key validation
  if (apiKey && apiKey === process.env.API_KEY) {
    req.authType = "api-key";
    return next();
  }

  // 2️⃣ JWT validation
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded;
      req.authType = "jwt";
      return next();
    } catch (err) {
      return res.status(401).json({ error: "Invalid token" });
    }
  }

  // 3️⃣ None provided → reject
  return res.status(401).json({ error: "Unauthorized" });
}
