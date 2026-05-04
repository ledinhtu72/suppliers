const mongoose = require("mongoose");

const addressSchema = new mongoose.Schema({
  street: { type: String, trim: true },
  district: { type: String, trim: true },
  city: { type: String, required: true, trim: true },
});

const contractSchema = new mongoose.Schema(
  {
    contractNumber: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    terms: { type: String, trim: true },
    value: { type: Number, default: 0 },
    currency: { type: String, default: "VND" },
    status: {
      type: String,
      enum: ["active", "expired", "terminated"],
      default: "active",
    },
    renewalReminder: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const performanceSchema = new mongoose.Schema(
  {
    period: { type: String, required: true }, // e.g., "2023-Q1"
    onTimeDelivery: { type: Number, min: 0, max: 100, default: 0 },
    qualityScore: { type: Number, min: 0, max: 100, default: 0 },
    responsiveness: { type: Number, min: 0, max: 100, default: 0 },
    overallRating: { type: Number, min: 0, max: 5, default: 0 },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

const messageSchema = new mongoose.Schema(
  {
    from: { type: String, required: true }, // user id or email
    to: { type: String, required: true }, // supplier id or email
    subject: { type: String, trim: true },
    content: { type: String, required: true },
    attachments: [{ type: String }], // file URLs
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const historyChangeSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    label: { type: String, required: true },
    oldValue: { type: String, default: "" },
    newValue: { type: String, default: "" },
  },
  { _id: false },
);

const historyEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["created", "updated", "deleted", "imported"],
      required: true,
    },
    source: { type: String, default: "web" },
    note: { type: String, default: "" },
    changedBy: {
      id: { type: String, default: "" },
      email: { type: String, default: "" },
      displayName: { type: String, default: "" },
      role: { type: String, default: "" },
    },
    changes: { type: [historyChangeSchema], default: [] },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const supplierSchema = new mongoose.Schema(
  {
    supplierCode: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    address: { type: addressSchema, required: true },
    taxCode: { type: String, trim: true },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    isDeleted: { type: Boolean, default: false },
    contracts: { type: [contractSchema], default: [] },
    performance: { type: [performanceSchema], default: [] },
    messages: { type: [messageSchema], default: [] },
    changeHistory: { type: [historyEntrySchema], default: [] },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Supplier", supplierSchema);
