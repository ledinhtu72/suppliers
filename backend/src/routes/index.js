const express = require("express");
const mongoose = require("mongoose");
const supplierRoutes = require("./supplier.routes");
const authRoutes = require("./auth.routes");
const userRoutes = require("./user.routes");
const Supplier = require("../models/supplier.model");
const User = require("../models/user.model");

const router = express.Router();

router.get("/debug/db", async (req, res) => {
  const [supplierCount, userCount] = await Promise.all([
    Supplier.countDocuments({}),
    User.countDocuments({}),
  ]);

  res.json({
    dbName: mongoose.connection.name,
    host: mongoose.connection.host,
    port: mongoose.connection.port,
    readyState: mongoose.connection.readyState,
    supplierCount,
    userCount,
  });
});

router.use("/auth", authRoutes);
router.use("/suppliers", supplierRoutes);
router.use("/users", userRoutes);

module.exports = router;
