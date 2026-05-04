const User = require("../models/user.model");
const { normalizeRole } = require("../middlewares/auth.middleware");

const ALLOWED_ROLES = ["admin", "editor", "viewer"];

const serializeUser = (user) => ({
  id: user._id,
  email: user.email,
  displayName: user.displayName,
  phone: user.phone || "",
  department: user.department || "",
  role: normalizeRole(user.role),
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const listUsers = async (req, res) => {
  const users = await User.find(
    {},
    "email displayName phone department role createdAt updatedAt",
  );
  res.json({ data: users.map(serializeUser) });
};

const updateUserRole = async (req, res) => {
  const role = normalizeRole(req.body.role);
  if (!role || !ALLOWED_ROLES.includes(role)) {
    return res
      .status(400)
      .json({ message: "Role phai la admin, editor hoac viewer" });
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ message: "Nguoi dung khong ton tai" });
  }

  if (String(user._id) === String(req.user.id)) {
    return res.status(400).json({ message: "Khong the thay doi vai tro cua chinh ban" });
  }

  user.role = role;
  await user.save();

  res.json({
    message: "Cap nhat vai tro nguoi dung thanh cong",
    data: serializeUser(user),
  });
};

const deleteUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ message: "Nguoi dung khong ton tai" });
  }

  if (String(user._id) === String(req.user.id)) {
    return res.status(400).json({ message: "Khong the xoa chinh ban" });
  }

  await user.deleteOne();

  res.json({ message: "Xoa nguoi dung thanh cong" });
};

module.exports = {
  listUsers,
  updateUserRole,
  deleteUser,
};
