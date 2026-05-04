import {
  BASE_URL,
  clearSession,
  getAccessToken,
  parseJson,
  refreshAccessToken,
  request,
} from "./client";

const buildSearchParams = (query = {}) => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) {
      params.set(key, value);
    }
  });
  return params;
};

const fetchSuppliers = async (query) =>
  request(`/suppliers?${buildSearchParams(query).toString()}`);

const fetchSupplierHistory = async (id) => request(`/suppliers/${id}/history`);

const fetchStats = async () => request("/suppliers/stats");

const createSupplier = async (supplier) =>
  request("/suppliers", {
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify(supplier),
  });

const updateSupplier = async (id, supplier) =>
  request(`/suppliers/${id}`, {
    method: "PUT",
    contentType: "application/json",
    body: JSON.stringify(supplier),
  });

const softDeleteSupplier = async (id) =>
  request(`/suppliers/${id}`, {
    method: "DELETE",
  });

const exportSuppliers = async (query, format) => {
  const params = buildSearchParams({ ...query, format });
  const runExport = async () =>
    fetch(`${BASE_URL}/suppliers/export?${params.toString()}`, {
      headers: (() => {
        const token = getAccessToken();
        return token ? { Authorization: `Bearer ${token}` } : {};
      })(),
    });

  let response = await runExport();
  if (response.status === 401) {
    const errorData = await parseJson(response);
    if (errorData.code === "AUTH_TOKEN_EXPIRED") {
      try {
        await refreshAccessToken();
        response = await runExport();
      } catch (error) {
        clearSession();
        throw error;
      }
    } else {
      throw new Error(errorData.message || "Export failed");
    }
  }

  if (!response.ok) {
    const data = await parseJson(response);
    throw new Error(data.message || "Export failed");
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `suppliers-export.${format === "csv" ? "csv" : "xlsx"}`;
  link.click();
  URL.revokeObjectURL(url);
};

const buildImportFormData = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return formData;
};

const previewImportSuppliers = async (file) =>
  request("/suppliers/import/preview", {
    method: "POST",
    body: buildImportFormData(file),
  });

const importSuppliers = async (file) =>
  request("/suppliers/import", {
    method: "POST",
    body: buildImportFormData(file),
  });

// Contract APIs
const fetchContracts = async (supplierId) =>
  request(`/suppliers/${supplierId}/contracts`);

const createContract = async (supplierId, contract) =>
  request(`/suppliers/${supplierId}/contracts`, {
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify(contract),
  });

const updateContract = async (supplierId, contractId, contract) =>
  request(`/suppliers/${supplierId}/contracts/${contractId}`, {
    method: "PUT",
    contentType: "application/json",
    body: JSON.stringify(contract),
  });

const deleteContract = async (supplierId, contractId) =>
  request(`/suppliers/${supplierId}/contracts/${contractId}`, {
    method: "DELETE",
  });

// Performance APIs
const fetchPerformance = async (supplierId) =>
  request(`/suppliers/${supplierId}/performance`);

const createPerformance = async (supplierId, performance) =>
  request(`/suppliers/${supplierId}/performance`, {
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify(performance),
  });

const updatePerformance = async (supplierId, performanceId, performance) =>
  request(`/suppliers/${supplierId}/performance/${performanceId}`, {
    method: "PUT",
    contentType: "application/json",
    body: JSON.stringify(performance),
  });

const deletePerformance = async (supplierId, performanceId) =>
  request(`/suppliers/${supplierId}/performance/${performanceId}`, {
    method: "DELETE",
  });

// Message APIs
const fetchMessages = async (supplierId) =>
  request(`/suppliers/${supplierId}/messages`);

const sendMessage = async (supplierId, message) =>
  request(`/suppliers/${supplierId}/messages`, {
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify(message),
  });

const markMessageRead = async (supplierId, messageId) =>
  request(`/suppliers/${supplierId}/messages/${messageId}/read`, {
    method: "PUT",
  });

export {
  fetchSuppliers,
  fetchSupplierHistory,
  fetchStats,
  createSupplier,
  updateSupplier,
  softDeleteSupplier,
  exportSuppliers,
  previewImportSuppliers,
  importSuppliers,
  fetchContracts,
  createContract,
  updateContract,
  deleteContract,
  fetchPerformance,
  createPerformance,
  updatePerformance,
  deletePerformance,
  fetchMessages,
  sendMessage,
  markMessageRead,
};
