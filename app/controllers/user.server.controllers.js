const Joi = require("joi");
const User = require("../models/user.server.model");

//---------------------------------------------------
// Validation Schemas
//---------------------------------------------------

const userSchema = Joi.object({
  first_name: Joi.string().min(1).required(),
  last_name: Joi.string().min(1).required(),
  email: Joi.string().email().required(),
  password: Joi.string()
    .min(8)
    .max(32)
    .pattern(/[A-Z]/, "uppercase")
    .pattern(/[a-z]/, "lowercase")
    .pattern(/[0-9]/, "number")
    .pattern(/[^A-Za-z0-9]/, "special")
    .required()
}).strict();

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
}).strict();

//---------------------------------------------------
// POST /users
//---------------------------------------------------

const create_account = (req, res) => {
  const { error, value } = userSchema.validate(req.body);
  if (error) return res.status(400).json({ error_message: error.details[0].message });

  User.addNewUser(value, (err, id) => {
    if (err?.code === "SQLITE_CONSTRAINT") {
      return res.status(400).json({ error_message: "Email already exists" });
    }
    if (err) return res.status(500).json({ error_message: "Database error" });
    res.status(201).json({ user_id: id });
  });
};

//---------------------------------------------------
// POST /login
//---------------------------------------------------

const login = (req, res) => {
  const { error, value } = loginSchema.validate(req.body);
  if (error) return res.status(400).json({ error_message: error.details[0].message });

  User.authenticateUser(value.email, value.password, (err, user_id) => {
    if (err === "User not found" || err === "Invalid credentials") {
      return res.status(400).json({ error_message: err });
    }
    if (err) return res.status(500).json({ error_message: "Database error" });

    User.getToken(user_id, (err, token) => {
      if (err) return res.status(500).json({ error_message: "Token error" });
      if (token) return res.status(200).json({ user_id, session_token: token });

      User.setToken(user_id, (err, newToken) => {
        if (err) return res.status(500).json({ error_message: "Token creation error" });
        res.status(200).json({ user_id, session_token: newToken });
      });
    });
  });
};

//---------------------------------------------------
// POST /logout
//---------------------------------------------------

const logout = (req, res) => {
  const token = req.headers["x-authorization"];
  if (!token) return res.status(401).json({ error_message: "Missing token" });

  User.getIDFromToken(token, (err, user_id) => {
    if (err || !user_id) return res.status(401).json({ error_message: "Invalid token" });

    User.removeToken(token, (err) => {
      if (err) return res.status(500).json({ error_message: "Logout error" });
      res.status(200).json({ message: "Logged out" });
    });
  });
};

//---------------------------------------------------
// GET /users/:user_id
//---------------------------------------------------

const get_user_details = (req, res) => {
  const user_id = parseInt(req.params.user_id);
  if (isNaN(user_id)) return res.status(400).json({ error_message: "Invalid user ID" });

  User.getUserDetails(user_id, (err, user) => {
    if (err) return res.status(500).json({ error_message: "Server error" });
    if (!user) return res.status(404).json({ error_message: "User not found" });
    res.status(200).json(user);
  });
};

module.exports = {
  create_account,
  login,
  logout,
  get_user_details
};