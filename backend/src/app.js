const express = require("express");
const cors = require("cors");
require("express-async-errors");

const routes = require("./routes");
const errorHandler = require("./middlewares/error.middleware");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", routes);

app.use((req, res) => {
  res.status(404).json({ message: "API endpoint not found" });
});

app.use(errorHandler);

module.exports = app;
