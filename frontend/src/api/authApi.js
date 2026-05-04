import { request } from "./client";

const login = async ({ email, password }) =>
  request("/auth/login", {
    method: "POST",
    contentType: "application/json",
    auth: false,
    body: JSON.stringify({ email, password }),
  });

const verifyMfa = async ({ mfaToken, code }) =>
  request("/auth/login/verify-mfa", {
    method: "POST",
    contentType: "application/json",
    auth: false,
    body: JSON.stringify({ mfaToken, code }),
  });

const register = async ({ displayName, email, password }) =>
  request("/auth/register", {
    method: "POST",
    contentType: "application/json",
    auth: false,
    body: JSON.stringify({ displayName, email, password }),
  });

const logout = async ({ refreshToken }) =>
  request("/auth/logout", {
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify({ refreshToken }),
  });

const fetchMe = async () => request("/auth/me");

const updateProfile = async ({ displayName, email, phone, department }) =>
  request("/auth/profile", {
    method: "PUT",
    contentType: "application/json",
    body: JSON.stringify({ displayName, email, phone, department }),
  });

const changePassword = async ({
  currentPassword,
  newPassword,
  confirmPassword,
}) =>
  request("/auth/password/change", {
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  });

const setupTotp = async () =>
  request("/auth/totp/setup", {
    method: "POST",
  });

const enableTotp = async ({ code }) =>
  request("/auth/totp/enable", {
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify({ code }),
  });

const disableTotp = async ({ code }) =>
  request("/auth/totp/disable", {
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify({ code }),
  });

const forgotPassword = async ({ email }) =>
  request("/auth/password/forgot", {
    method: "POST",
    contentType: "application/json",
    auth: false,
    body: JSON.stringify({ email }),
  });

const resetPassword = async ({ email, code, newPassword }) =>
  request("/auth/password/reset", {
    method: "POST",
    contentType: "application/json",
    auth: false,
    body: JSON.stringify({ email, code, newPassword }),
  });

export {
  login,
  verifyMfa,
  register,
  logout,
  fetchMe,
  updateProfile,
  changePassword,
  setupTotp,
  enableTotp,
  disableTotp,
  forgotPassword,
  resetPassword,
};
