const express = require("express");
const multer = require("multer");
const supplierController = require("../controllers/supplier.controller");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");

const upload = multer({ storage: multer.memoryStorage() });
const router = express.Router();

router.use(authenticate);

router.get("/", supplierController.getSuppliers);
router.get("/stats", supplierController.getSupplierStats);
router.get("/export", supplierController.exportSuppliers);
router.get("/:id/history", supplierController.getSupplierHistory);
router.get("/:id", supplierController.getSupplierById);
router.post(
  "/",
  authorizeRoles("admin", "editor"),
  supplierController.createSupplier,
);
router.put(
  "/:id",
  authorizeRoles("admin", "editor"),
  supplierController.updateSupplier,
);
router.delete(
  "/:id",
  authorizeRoles("admin"),
  supplierController.softDeleteSupplier,
);
router.post(
  "/import/preview",
  authorizeRoles("admin", "editor"),
  upload.single("file"),
  supplierController.previewImportSuppliers,
);
router.post(
  "/import",
  authorizeRoles("admin", "editor"),
  upload.single("file"),
  supplierController.importSuppliers,
);

// Contract routes
router.get("/:id/contracts", supplierController.getContracts);
router.post(
  "/:id/contracts",
  authorizeRoles("admin", "editor"),
  supplierController.addContract,
);
router.put(
  "/:id/contracts/:contractId",
  authorizeRoles("admin", "editor"),
  supplierController.updateContract,
);
router.delete(
  "/:id/contracts/:contractId",
  authorizeRoles("admin"),
  supplierController.deleteContract,
);

// Performance routes
router.get("/:id/performance", supplierController.getPerformance);
router.post(
  "/:id/performance",
  authorizeRoles("admin", "editor"),
  supplierController.addPerformance,
);
router.put(
  "/:id/performance/:performanceId",
  authorizeRoles("admin", "editor"),
  supplierController.updatePerformance,
);
router.delete(
  "/:id/performance/:performanceId",
  authorizeRoles("admin"),
  supplierController.deletePerformance,
);

// Message routes
router.get("/:id/messages", supplierController.getMessages);
router.post(
  "/:id/messages",
  authorizeRoles("admin", "editor"),
  supplierController.sendMessage,
);
router.put("/:id/messages/:messageId/read", supplierController.markMessageRead);

module.exports = router;
