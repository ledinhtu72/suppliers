const xlsx = require("xlsx");

const parseExcelBuffer = (buffer) => {
  const workbook = xlsx.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  return xlsx.utils.sheet_to_json(worksheet, { defval: "" });
};

const buildExcelBuffer = (rows, format = "xlsx") => {
  const workbook = xlsx.utils.book_new();
  const worksheet = xlsx.utils.json_to_sheet(rows);
  xlsx.utils.book_append_sheet(workbook, worksheet, "Suppliers");
  return xlsx.write(workbook, {
    type: "buffer",
    bookType: format === "csv" ? "csv" : "xlsx",
  });
};

module.exports = {
  parseExcelBuffer,
  buildExcelBuffer,
};
