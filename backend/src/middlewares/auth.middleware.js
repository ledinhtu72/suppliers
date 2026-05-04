const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "suppliers-secret";

const normalizeRole = (role) => {
  if (!role || role === "user") {
    return "viewer";
  }
  return role;
};

const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Unauthorized: Missing token",
      code: "AUTH_MISSING_TOKEN",
    });
  }

  const token = authHeader.split(" ")[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.tokenType !== "access") {
      return res.status(401).json({
        message: "Unauthorized: Invalid token type",
        code: "AUTH_INVALID_TOKEN",
      });
    }

    req.user = {
      ...payload,
      role: normalizeRole(payload.role),
    };
    next();
  } catch (error) {
    const code =
      error.name === "TokenExpiredError" ? "AUTH_TOKEN_EXPIRED" : "AUTH_INVALID_TOKEN";
    const message =
      error.name === "TokenExpiredError"
        ? "Unauthorized: Token expired"
        : "Unauthorized: Invalid token";

    return res.status(401).json({ message, code });
  }
};

const authorizeRoles = (...requiredRoles) => {
  const normalizedRequiredRoles = requiredRoles.map(normalizeRole);
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized", code: "AUTH_REQUIRED" });
    }

    if (!normalizedRequiredRoles.includes(normalizeRole(req.user.role))) {
      return res.status(403).json({
        message: "Forbidden: Insufficient permissions",
        code: "AUTH_FORBIDDEN",
      });
    }

    next();
  };
};

module.exports = { authenticate, authorizeRoles, normalizeRole };
