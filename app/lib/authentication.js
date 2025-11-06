const User = require("../models/user.server.model");

// Strict authentication: blocks if token is missing or invalid
const authenticate = (req, res, next) => {
  const token = req.headers["x-authorization"];

  if (!token) {
    return res.status(401).json({ error_message: "Missing token" });
  }

  User.getIDFromToken(token, (err, user_id) => {
    if (err || !user_id) {
      return res.status(401).json({ error_message: "Invalid token" });
    }

    req.user_id = user_id;
    next();
  });
};

// Optional authentication: attaches user_id if token is valid, but never blocks
const optionalAuth = (req, res, next) => {
  const token = req.headers["x-authorization"];
  if (!token) return next(); // No token, proceed anonymously

  User.getIDFromToken(token, (err, user_id) => {
    if (!err && user_id) {
      req.user_id = user_id;
    }
    next(); // Always proceed
  });
};

module.exports = {
  authenticate,
  optionalAuth
};