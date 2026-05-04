const errorHandler = (err, req, res, next) => {
  console.error(err);

  if (err.name === "ValidationError") {
    return res.status(400).json({ message: err.message, errors: err.errors });
  }

  if (err.name === "MongoServerError" && err.code === 11000) {
    const key = Object.keys(err.keyValue)[0];
    return res
      .status(409)
      .json({ message: `${key} đã tồn tại`, key, value: err.keyValue[key] });
  }

  res
    .status(err.status || 500)
    .json({ message: err.message || "Internal Server Error" });
};

module.exports = errorHandler;
