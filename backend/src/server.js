const dotenv = require("dotenv");

dotenv.config();

const app = require("./app");
const connectDB = require("./config/db");
const User = require("./models/user.model");

const PORT = process.env.PORT || 3000;
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/suppliers_db";

const seedDefaultUsers = async () => {
  const defaultUsers = [
    {
      email: "ledinhtu0702@gmail.com",
      password: "123456",
      displayName: "Admin",
      role: "admin",
    },
    {
      email: "user@gmail.com",
      password: "123456",
      displayName: "Người dùng",
      role: "user",
    },
  ];

  for (const entry of defaultUsers) {
    const exists = await User.exists({ email: entry.email });
    if (!exists) {
      await User.create(entry);
      console.log(`Seeded default account: ${entry.email}`);
    }
  }
};

connectDB(MONGODB_URI)
  .then(async () => {
    await seedDefaultUsers();
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to connect to MongoDB:", error);
    process.exit(1);
  });
