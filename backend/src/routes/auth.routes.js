const express = require("express");
const authController = require("../controllers/auth.controller");
const { authenticate } = require("../middlewares/auth.middleware");

const router = express.Router();

router.post("/login", authController.login);
router.post("/login/verify-mfa", authController.verifyMfa);
router.post("/register", authController.register);
router.post("/refresh", authController.refreshAccessToken);
router.post("/logout", authenticate, authController.logout);
router.get("/me", authenticate, authController.me);
router.put("/profile", authenticate, authController.updateProfile);
router.post("/password/change", authenticate, authController.changePassword);
router.post("/totp/setup", authenticate, authController.getTotpSetup);
router.post("/totp/enable", authenticate, authController.enableTotp);
router.post("/totp/disable", authenticate, authController.disableTotp);
router.post("/password/forgot", authController.forgotPassword);
router.post("/password/reset", authController.resetPassword);

module.exports = router;
