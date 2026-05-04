const Supplier = require("../models/supplier.model");
const { parseExcelBuffer, buildExcelBuffer } = require("../utils/excel.util");

const FIELD_LABELS = {
  supplierCode: "Ma NCC",
  name: "Ten",
  contactPerson: "Nguoi lien he",
  phone: "Dien thoai",
  email: "Email",
  taxCode: "Ma so thue",
  status: "Trang thai",
  isDeleted: "Da xoa mem",
  "address.street": "Dia chi",
  "address.district": "Quan/Huyen",
  "address.city": "Thanh pho",
};

const TRACKED_FIELDS = Object.keys(FIELD_LABELS);

const cleanValue = (value) => {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value);
};

const getFieldValue = (supplier, field) =>
  field.split(".").reduce((current, key) => current?.[key], supplier);

const buildActor = (req, fallbackDisplayName = "System") => ({
  id: cleanValue(req?.user?.id),
  email: cleanValue(req?.user?.email),
  displayName: cleanValue(req?.user?.displayName) || fallbackDisplayName,
  role: cleanValue(req?.user?.role),
});

const buildChanges = (before, after, fields = TRACKED_FIELDS) =>
  fields.reduce((changes, field) => {
    const oldValue = cleanValue(getFieldValue(before, field));
    const newValue = cleanValue(getFieldValue(after, field));

    if (oldValue !== newValue) {
      changes.push({
        field,
        label: FIELD_LABELS[field] || field,
        oldValue,
        newValue,
      });
    }

    return changes;
  }, []);

const appendHistory = (supplier, { action, req, source, note, changes }) => {
  supplier.changeHistory.push({
    action,
    source,
    note: note || "",
    changedBy: buildActor(req),
    changes: changes || [],
    changedAt: new Date(),
  });
};

const normalizeSupplierPayload = (payload) => ({
  supplierCode: cleanValue(payload.supplierCode),
  name: cleanValue(payload.name),
  contactPerson: cleanValue(payload.contactPerson),
  phone: cleanValue(payload.phone),
  email: cleanValue(payload.email).toLowerCase(),
  taxCode: cleanValue(payload.taxCode),
  status: cleanValue(payload.status) === "inactive" ? "inactive" : "active",
  address: {
    street: cleanValue(payload.address?.street),
    district: cleanValue(payload.address?.district),
    city: cleanValue(payload.address?.city),
  },
});

const buildFilter = ({
  search,
  status,
  city,
  district,
  contactPerson,
  taxCode,
  createdFrom,
  createdTo,
}) => {
  const filter = { isDeleted: false };

  if (status) {
    filter.status = status;
  }

  if (city) {
    filter["address.city"] = new RegExp(city, "i");
  }

  if (district) {
    filter["address.district"] = new RegExp(district, "i");
  }

  if (contactPerson) {
    filter.contactPerson = new RegExp(contactPerson, "i");
  }

  if (taxCode) {
    filter.taxCode = new RegExp(taxCode, "i");
  }

  if (createdFrom || createdTo) {
    filter.createdAt = {};
    if (createdFrom) {
      filter.createdAt.$gte = new Date(createdFrom);
    }
    if (createdTo) {
      const endDate = new Date(createdTo);
      endDate.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = endDate;
    }
  }

  if (search) {
    const regex = new RegExp(search, "i");
    filter.$or = [
      { name: regex },
      { supplierCode: regex },
      { email: regex },
      { phone: regex },
      { contactPerson: regex },
      { taxCode: regex },
      { "address.city": regex },
      { "address.district": regex },
      { "address.street": regex },
    ];
  }

  return filter;
};

const buildImportRow = (row) => ({
  supplierCode:
    row.supplierCode || row["Supplier Code"] || row.MaNCC || row["Ma NCC"],
  name: row.name || row.Name || row["Ten nha cung cap"],
  contactPerson:
    row.contactPerson || row["Contact Person"] || row["Nguoi lien he"],
  phone: row.phone || row.Phone || row["So dien thoai"],
  email: row.email || row.Email,
  taxCode: row.taxCode || row["Tax Code"] || row["Ma so thue"],
  status: row.status || row.Status || "active",
  address: {
    street: row.street || row.Street || row["Dia chi"],
    district: row.district || row.District || row["Quan/Huyen"],
    city: row.city || row.City || row["Thanh pho"],
  },
});

const validateImportRows = async (rows) => {
  const processedCodes = new Set();
  const normalizedRows = rows.map((row) =>
    normalizeSupplierPayload(buildImportRow(row)),
  );
  const review = [];

  for (const item of normalizedRows) {
    const issues = [];

    if (
      !item.supplierCode ||
      !item.name ||
      !item.phone ||
      !item.email ||
      !item.address.city
    ) {
      issues.push(
        "Thieu du lieu bat buoc: supplierCode, name, phone, email, city",
      );
    }

    if (processedCodes.has(item.supplierCode)) {
      issues.push(`Trung supplierCode trong file import: ${item.supplierCode}`);
    }

    const [existingByCode, existingByEmail] = await Promise.all([
      Supplier.findOne({ supplierCode: item.supplierCode }).select(
        "_id supplierCode",
      ),
      Supplier.findOne({ email: item.email }).select("_id supplierCode email"),
    ]);

    if (
      existingByEmail &&
      (!existingByCode ||
        existingByEmail._id.toString() !== existingByCode._id.toString())
    ) {
      issues.push(`Email da thuoc ve nha cung cap khac: ${item.email}`);
    }

    review.push({
      data: item,
      action: existingByCode ? "update" : "create",
      valid: issues.length === 0,
      issues,
    });

    processedCodes.add(item.supplierCode);
  }

  return review;
};

const createSupplier = async (req, res) => {
  const payload = normalizeSupplierPayload(req.body);
  const supplier = new Supplier(payload);

  appendHistory(supplier, {
    action: "created",
    req,
    source: "web",
    note: "Tao moi nha cung cap",
    changes: buildChanges({}, supplier.toObject()),
  });

  await supplier.save();
  res.status(201).json({ message: "Supplier created", data: supplier });
};

const getSuppliers = async (req, res) => {
  const { page = 1, limit = 10, sort, ...filters } = req.query;
  const pageNumber = Math.max(1, parseInt(page, 10));
  const limitNumber = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const filter = buildFilter(filters);

  const sortOption = {};
  if (sort) {
    const direction = sort.startsWith("-") ? -1 : 1;
    const key = sort.replace(/^-/, "");
    sortOption[key] = direction;
  } else {
    sortOption.createdAt = -1;
  }

  const [total, suppliers] = await Promise.all([
    Supplier.countDocuments(filter),
    Supplier.find(filter)
      .sort(sortOption)
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber),
  ]);

  res.json({
    data: suppliers,
    pagination: {
      total,
      page: pageNumber,
      limit: limitNumber,
      pages: Math.ceil(total / limitNumber),
    },
  });
};

const getSupplierById = async (req, res) => {
  const supplier = await Supplier.findOne({
    _id: req.params.id,
    isDeleted: false,
  });

  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  res.json({ data: supplier });
};

const getSupplierHistory = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id).select(
    "supplierCode name isDeleted changeHistory",
  );

  if (!supplier || supplier.isDeleted) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  res.json({
    data: {
      supplierId: supplier._id,
      supplierCode: supplier.supplierCode,
      name: supplier.name,
      history: [...(supplier.changeHistory || [])].reverse(),
    },
  });
};

const updateSupplier = async (req, res) => {
  const supplier = await Supplier.findOne({
    _id: req.params.id,
    isDeleted: false,
  });

  if (!supplier) {
    return res
      .status(404)
      .json({ message: "Supplier not found or already deleted" });
  }

  const before = supplier.toObject();
  const payload = normalizeSupplierPayload(req.body);

  Object.assign(supplier, payload);
  const after = supplier.toObject();
  const changes = buildChanges(before, after);

  if (!changes.length) {
    return res.json({ message: "No changes detected", data: supplier });
  }

  appendHistory(supplier, {
    action: "updated",
    req,
    source: "web",
    note: "Cap nhat thong tin nha cung cap",
    changes,
  });

  await supplier.save();

  res.json({ message: "Supplier updated", data: supplier });
};

const softDeleteSupplier = async (req, res) => {
  const supplier = await Supplier.findOne({
    _id: req.params.id,
    isDeleted: false,
  });

  if (!supplier) {
    return res
      .status(404)
      .json({ message: "Supplier not found or already deleted" });
  }

  supplier.isDeleted = true;
  appendHistory(supplier, {
    action: "deleted",
    req,
    source: "web",
    note: "Xoa mem nha cung cap",
    changes: [
      {
        field: "isDeleted",
        label: FIELD_LABELS.isDeleted,
        oldValue: "false",
        newValue: "true",
      },
    ],
  });

  await supplier.save();

  res.json({ message: "Supplier soft deleted", data: supplier });
};

const previewImportSuppliers = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "File Excel bat buoc" });
  }

  const rows = parseExcelBuffer(req.file.buffer);
  if (!rows.length) {
    return res
      .status(400)
      .json({ message: "File Excel khong chua du lieu hop le" });
  }

  const review = await validateImportRows(rows);
  const validRows = review.filter((item) => item.valid);

  res.json({
    message: "Preview import completed",
    summary: {
      totalRows: review.length,
      validRows: validRows.length,
      invalidRows: review.length - validRows.length,
      createCount: validRows.filter((item) => item.action === "create").length,
      updateCount: validRows.filter((item) => item.action === "update").length,
    },
    rows: review.map((item, index) => ({
      index: index + 1,
      action: item.action,
      valid: item.valid,
      supplierCode: item.data.supplierCode,
      name: item.data.name,
      email: item.data.email,
      city: item.data.address.city,
      issues: item.issues,
    })),
  });
};

const importSuppliers = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "File Excel bat buoc" });
  }

  const rows = parseExcelBuffer(req.file.buffer);
  if (!rows.length) {
    return res
      .status(400)
      .json({ message: "File Excel khong chua du lieu hop le" });
  }

  const review = await validateImportRows(rows);
  const created = [];
  const updated = [];
  const errors = [];

  for (const item of review) {
    if (!item.valid) {
      errors.push({
        row: item.data,
        message: item.issues.join("; "),
      });
      continue;
    }

    const existingSupplier = await Supplier.findOne({
      supplierCode: item.data.supplierCode,
    });

    if (existingSupplier) {
      const before = existingSupplier.toObject();
      Object.assign(existingSupplier, item.data, { isDeleted: false });
      const changes = buildChanges(before, existingSupplier.toObject());

      appendHistory(existingSupplier, {
        action: "imported",
        req,
        source: "import",
        note: "Cap nhat bang import Excel",
        changes,
      });

      await existingSupplier.save();
      updated.push(existingSupplier);
    } else {
      const supplier = new Supplier(item.data);
      appendHistory(supplier, {
        action: "imported",
        req,
        source: "import",
        note: "Tao moi bang import Excel",
        changes: buildChanges({}, supplier.toObject()),
      });
      await supplier.save();
      created.push(supplier);
    }
  }

  res.json({
    message: "Import completed",
    createdCount: created.length,
    updatedCount: updated.length,
    skippedCount: errors.length,
    errors,
  });
};

const exportSuppliers = async (req, res) => {
  const { format = "xlsx", ...filters } = req.query;
  const filter = buildFilter(filters);
  const suppliers = await Supplier.find(filter).sort({ createdAt: -1 });

  const rows = suppliers.map((supplier) => ({
    supplierCode: supplier.supplierCode,
    name: supplier.name,
    contactPerson: supplier.contactPerson,
    phone: supplier.phone,
    email: supplier.email,
    street: supplier.address?.street || "",
    district: supplier.address?.district || "",
    city: supplier.address?.city || "",
    taxCode: supplier.taxCode,
    status: supplier.status,
    createdAt: supplier.createdAt.toISOString(),
    updatedAt: supplier.updatedAt.toISOString(),
  }));

  const normalizedFormat = format === "csv" ? "csv" : "xlsx";
  const buffer = buildExcelBuffer(rows, normalizedFormat);
  const contentType =
    normalizedFormat === "csv"
      ? "text/csv; charset=utf-8"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const extension = normalizedFormat === "csv" ? "csv" : "xlsx";

  res.setHeader("Content-Type", contentType);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="suppliers-export.${extension}"`,
  );
  res.send(buffer);
};

const getSupplierStats = async (req, res) => {
  const filter = { isDeleted: false };
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [total, active, inactive, cityDistribution, monthlyTrend] =
    await Promise.all([
      Supplier.countDocuments(filter),
      Supplier.countDocuments({ ...filter, status: "active" }),
      Supplier.countDocuments({ ...filter, status: "inactive" }),
      Supplier.aggregate([
        { $match: filter },
        {
          $group: {
            _id: { $ifNull: ["$address.city", "Chua ro"] },
            value: { $sum: 1 },
          },
        },
        { $sort: { value: -1, _id: 1 } },
        { $limit: 5 },
        { $project: { _id: 0, label: "$_id", value: 1 } },
      ]),
      Supplier.aggregate([
        {
          $match: {
            ...filter,
            createdAt: { $gte: startOfMonth },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$createdAt" },
              month: { $month: "$createdAt" },
            },
            value: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]),
    ]);

  const monthlyMap = new Map(
    monthlyTrend.map((item) => [
      `${item._id.year}-${item._id.month}`,
      item.value,
    ]),
  );

  const monthlySeries = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
    return {
      label: `T${date.getMonth() + 1}`,
      value: monthlyMap.get(key) || 0,
    };
  });

  res.json({
    total,
    active,
    inactive,
    statusBreakdown: [
      { label: "Active", value: active },
      { label: "Inactive", value: inactive },
    ],
    cityDistribution,
    monthlyTrend: monthlySeries,
  });
};

const addContract = async (req, res) => {
  const { id } = req.params;
  const contractData = req.body;

  const supplier = await Supplier.findById(id);
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  supplier.contracts.push(contractData);
  await supplier.save();

  res
    .status(201)
    .json({
      message: "Contract added successfully",
      contract: supplier.contracts[supplier.contracts.length - 1],
    });
};

const updateContract = async (req, res) => {
  const { id, contractId } = req.params;
  const updates = req.body;

  const supplier = await Supplier.findById(id);
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  const contract = supplier.contracts.id(contractId);
  if (!contract) {
    return res.status(404).json({ message: "Contract not found" });
  }

  Object.assign(contract, updates);
  await supplier.save();

  res.json({ message: "Contract updated successfully", contract });
};

const deleteContract = async (req, res) => {
  const { id, contractId } = req.params;

  const supplier = await Supplier.findById(id);
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  supplier.contracts.pull(contractId);
  await supplier.save();

  res.json({ message: "Contract deleted successfully" });
};

const getContracts = async (req, res) => {
  const { id } = req.params;

  const supplier = await Supplier.findById(id).select("contracts");
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  res.json(supplier.contracts);
};

const addPerformance = async (req, res) => {
  const { id } = req.params;
  const performanceData = req.body;

  const supplier = await Supplier.findById(id);
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  supplier.performance.push(performanceData);
  await supplier.save();

  res
    .status(201)
    .json({
      message: "Performance record added successfully",
      performance: supplier.performance[supplier.performance.length - 1],
    });
};

const updatePerformance = async (req, res) => {
  const { id, performanceId } = req.params;
  const updates = req.body;

  const supplier = await Supplier.findById(id);
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  const performance = supplier.performance.id(performanceId);
  if (!performance) {
    return res.status(404).json({ message: "Performance record not found" });
  }

  Object.assign(performance, updates);
  await supplier.save();

  res.json({ message: "Performance record updated successfully", performance });
};

const deletePerformance = async (req, res) => {
  const { id, performanceId } = req.params;

  const supplier = await Supplier.findById(id);
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  supplier.performance.pull(performanceId);
  await supplier.save();

  res.json({ message: "Performance record deleted successfully" });
};

const getPerformance = async (req, res) => {
  const { id } = req.params;

  const supplier = await Supplier.findById(id).select("performance");
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  res.json(supplier.performance);
};

const sendMessage = async (req, res) => {
  const { id } = req.params;
  const messageData = req.body;

  const supplier = await Supplier.findById(id);
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  supplier.messages.push(messageData);
  await supplier.save();

  res
    .status(201)
    .json({
      message: "Message sent successfully",
      message: supplier.messages[supplier.messages.length - 1],
    });
};

const getMessages = async (req, res) => {
  const { id } = req.params;

  const supplier = await Supplier.findById(id).select("messages");
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  res.json(supplier.messages);
};

const markMessageRead = async (req, res) => {
  const { id, messageId } = req.params;

  const supplier = await Supplier.findById(id);
  if (!supplier) {
    return res.status(404).json({ message: "Supplier not found" });
  }

  const message = supplier.messages.id(messageId);
  if (!message) {
    return res.status(404).json({ message: "Message not found" });
  }

  message.read = true;
  await supplier.save();

  res.json({ message: "Message marked as read" });
};

module.exports = {
  createSupplier,
  getSuppliers,
  getSupplierById,
  getSupplierHistory,
  updateSupplier,
  softDeleteSupplier,
  previewImportSuppliers,
  importSuppliers,
  exportSuppliers,
  getSupplierStats,
  addContract,
  updateContract,
  deleteContract,
  getContracts,
  addPerformance,
  updatePerformance,
  deletePerformance,
  getPerformance,
  sendMessage,
  getMessages,
  markMessageRead,
};
