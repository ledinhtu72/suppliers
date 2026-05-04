const express = require("express");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");
const userController = require("../controllers/user.controller");

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles("admin"));

router.get("/", userController.listUsers);
router.put("/:id/role", userController.updateUserRole);
router.delete("/:id", userController.deleteUser);

module.exports = router;
