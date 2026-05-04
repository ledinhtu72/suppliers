const mongoose = require("mongoose");

const connectDB = async (uri) => {
  mongoose.set("strictQuery", false);
  const connection = await mongoose.connect(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  const { host, name, port } = connection.connection;
  console.log(
    `Connected to MongoDB: db=${name} host=${host}${port ? `:${port}` : ""}`,
  );
};

module.exports = connectDB;
