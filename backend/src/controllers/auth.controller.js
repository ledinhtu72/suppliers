const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const emailService = require("../services/email.service");
const {
  generateBase32Secret,
  verifyTotp,
  buildOtpAuthUrl,
} = require("../utils/totp.util");

const JWT_SECRET = process.env.JWT_SECRET || "suppliers-secret";
const ACCESS_TOKEN_EXPIRES_IN = process.env.ACCESS_TOKEN_EXPIRES_IN || "15m";
const REFRESH_TOKEN_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN || "7d";
const REFRESH_TOKEN_TTL_MS =
  Number(process.env.REFRESH_TOKEN_TTL_MS) || 7 * 24 * 60 * 60 * 1000;
const MFA_TOKEN_EXPIRES_IN = process.env.MFA_TOKEN_EXPIRES_IN || "10m";
const MFA_CODE_TTL_MS = Number(process.env.MFA_CODE_TTL_MS) || 10 * 60 * 1000;
const TOTP_ISSUER = process.env.TOTP_ISSUER || "SupplierPro";
const ALLOWED_ROLES = ["admin", "editor", "viewer"];

const normalizeRole = (role) => {
  if (!role || role === "user") {
    return "viewer";
  }
  return ALLOWED_ROLES.includes(role) ? role : "viewer";
};

const serializeUser = (user) => ({
  id: user._id,
  email: user.email,
  role: normalizeRole(user.role),
  displayName: user.displayName,
  phone: user.phone || "",
  department: user.department || "",
  totpEnabled: Boolean(user.totpEnabled),
});

const buildTokenPayload = (user, tokenType) => ({
  id: user._id,
  email: user.email,
  role: normalizeRole(user.role),
  displayName: user.displayName,
  tokenType,
});

const signAccessToken = (user) =>
  jwt.sign(buildTokenPayload(user, "access"), JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRES_IN,
  });

const signRefreshToken = (user) =>
  jwt.sign(buildTokenPayload(user, "refresh"), JWT_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRES_IN,
  });

const signMfaToken = (user) =>
  jwt.sign(buildTokenPayload(user, "mfa"), JWT_SECRET, {
    expiresIn: MFA_TOKEN_EXPIRES_IN,
  });

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const buildAuthResponse = (user, accessToken, refreshToken) => ({
  data: serializeUser(user),
  accessToken,
  refreshToken,
  accessTokenExpiresIn: ACCESS_TOKEN_EXPIRES_IN,
  refreshTokenExpiresIn: REFRESH_TOKEN_EXPIRES_IN,
});

const persistRefreshToken = async (user, refreshToken) => {
  user.role = normalizeRole(user.role);
  user.refreshTokenHash = hashToken(refreshToken);
  user.refreshTokenExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  await user.save();
};

const issueAuthTokens = async (user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await persistRefreshToken(user, refreshToken);
  return buildAuthResponse(user, accessToken, refreshToken);
};

const clearRefreshToken = async (user) => {
  user.refreshTokenHash = null;
  user.refreshTokenExpiresAt = null;
  await user.save();
};

const generateCode = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

const buildMfaResponse = ({ user, mfaToken, method, emailResult }) => {
  const response = {
    mfaRequired: true,
    mfaMethod: method,
    message:
      method === "totp"
        ? "Nhap ma TOTP tu Google Authenticator"
        : "Ma MFA da duoc gui den email cua ban",
    mfaToken,
    email: user.email,
    displayName: user.displayName,
    expiresIn: MFA_TOKEN_EXPIRES_IN,
  };

  if (emailResult?.usedTestMailbox) {
    response.debugPreviewUrl = emailResult.previewUrl;
    response.debugMessage =
      "SMTP chua duoc cau hinh. Ma MFA dang duoc gui qua hop thu test va log terminal.";
  }

  return response;
};

const sendLoginMfa = async (user) => {
  if (user.totpEnabled && user.totpSecret) {
    return buildMfaResponse({
      user,
      mfaToken: signMfaToken(user),
      method: "totp",
    });
  }

  const code = generateCode();
  user.mfaLoginCodeHash = hashToken(code);
  user.mfaLoginExpires = new Date(Date.now() + MFA_CODE_TTL_MS);
  await user.save();

  const emailResult = await emailService.sendMfaCode({
    to: user.email,
    displayName: user.displayName,
    code,
  });

  return buildMfaResponse({
    user,
    mfaToken: signMfaToken(user),
    method: "email",
    emailResult,
  });
};

const clearMfaState = async (user) => {
  user.mfaLoginCodeHash = null;
  user.mfaLoginExpires = null;
  await user.save();
};

const login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: "Email va mat khau la bat buoc" });
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: "Email hoac mat khau khong dung" });
  }

  res.json(await sendLoginMfa(user));
};

const verifyMfa = async (req, res) => {
  const { mfaToken, code } = req.body;
  if (!mfaToken || !code) {
    return res.status(400).json({ message: "MFA token va ma xac minh la bat buoc" });
  }

  try {
    const payload = jwt.verify(mfaToken, JWT_SECRET);
    if (payload.tokenType !== "mfa") {
      return res.status(401).json({ message: "MFA token khong hop le" });
    }

    const user = await User.findById(payload.id);
    if (!user) {
      return res.status(401).json({ message: "Phien MFA khong hop le" });
    }

    if (user.totpEnabled && user.totpSecret) {
      const validTotp = verifyTotp({
        secret: user.totpSecret,
        token: code,
      });

      if (!validTotp) {
        return res.status(401).json({ message: "Ma TOTP khong dung" });
      }

      return res.json(await issueAuthTokens(user));
    }

    if (!user.mfaLoginCodeHash || !user.mfaLoginExpires) {
      return res.status(401).json({ message: "Phien MFA khong hop le" });
    }

    if (user.mfaLoginExpires.getTime() < Date.now()) {
      await clearMfaState(user);
      return res.status(401).json({ message: "Ma MFA da het han" });
    }

    if (user.mfaLoginCodeHash !== hashToken(code)) {
      return res.status(401).json({ message: "Ma MFA khong dung" });
    }

    await clearMfaState(user);
    return res.json(await issueAuthTokens(user));
  } catch (error) {
    return res.status(401).json({ message: "MFA token khong hop le" });
  }
};

const register = async (req, res) => {
  const { email, password, displayName } = req.body;
  if (!email || !password || !displayName) {
    return res.status(400).json({
      message: "Email, mat khau va ten hien thi la bat buoc",
    });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return res.status(409).json({ message: "Email da ton tai" });
  }

  const user = await User.create({
    email: normalizedEmail,
    password,
    displayName: displayName.trim(),
    role: "viewer",
  });

  res.status(201).json(await issueAuthTokens(user));
};

const refreshAccessToken = async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(400).json({ message: "Refresh token la bat buoc" });
  }

  try {
    const payload = jwt.verify(refreshToken, JWT_SECRET);
    if (payload.tokenType !== "refresh") {
      return res.status(401).json({ message: "Refresh token khong hop le" });
    }

    const user = await User.findById(payload.id);
    if (!user || !user.refreshTokenHash || !user.refreshTokenExpiresAt) {
      return res.status(401).json({ message: "Refresh token khong hop le" });
    }

    if (user.refreshTokenExpiresAt.getTime() < Date.now()) {
      await clearRefreshToken(user);
      return res.status(401).json({ message: "Refresh token da het han" });
    }

    if (user.refreshTokenHash !== hashToken(refreshToken)) {
      await clearRefreshToken(user);
      return res.status(401).json({ message: "Refresh token khong hop le" });
    }

    res.json(await issueAuthTokens(user));
  } catch (error) {
    return res.status(401).json({ message: "Refresh token khong hop le" });
  }
};

const logout = async (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    try {
      const payload = jwt.verify(refreshToken, JWT_SECRET);
      const user = await User.findById(payload.id);
      if (user) {
        await clearRefreshToken(user);
      }
    } catch {
      // ignore invalid token and still return success
    }
  } else if (req.user?.id) {
    const user = await User.findById(req.user.id);
    if (user) {
      await clearRefreshToken(user);
    }
  }

  res.json({ message: "Dang xuat thanh cong" });
};

const me = async (req, res) => {
  if (!req.user?.id) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ message: "Nguoi dung khong ton tai" });
  }

  res.json({ data: serializeUser(user) });
};

const updateProfile = async (req, res) => {
  const { displayName, email, phone, department } = req.body;
  if (!displayName || !email) {
    return res.status(400).json({
      message: "Ten hien thi va email la bat buoc",
    });
  }

  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ message: "Nguoi dung khong ton tai" });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({
    email: normalizedEmail,
    _id: { $ne: user._id },
  });

  if (existingUser) {
    return res.status(409).json({ message: "Email da duoc su dung boi tai khoan khac" });
  }

  user.displayName = displayName.trim();
  user.email = normalizedEmail;
  user.phone = (phone || "").trim();
  user.department = (department || "").trim();
  await user.save();

  res.json({
    message: "Cap nhat ho so thanh cong",
    ...(await issueAuthTokens(user)),
  });
};

const changePassword = async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  if (!currentPassword || !newPassword || !confirmPassword) {
    return res.status(400).json({
      message: "Mat khau hien tai, mat khau moi va xac nhan mat khau la bat buoc",
    });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({
      message: "Mat khau moi phai co it nhat 6 ky tu",
    });
  }

  if (newPassword !== confirmPassword) {
    return res.status(400).json({
      message: "Xac nhan mat khau moi khong khop",
    });
  }

  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ message: "Nguoi dung khong ton tai" });
  }

  const passwordMatched = await user.comparePassword(currentPassword);
  if (!passwordMatched) {
    return res.status(400).json({ message: "Mat khau hien tai khong dung" });
  }

  user.password = newPassword;
  await user.save();

  res.json({
    message: "Doi mat khau thanh cong",
    ...(await issueAuthTokens(user)),
  });
};

const getTotpSetup = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ message: "Nguoi dung khong ton tai" });
  }

  const secret = generateBase32Secret();
  user.totpTempSecret = secret;
  await user.save();

  res.json({
    data: {
      secret,
      otpauthUrl: buildOtpAuthUrl({
        secret,
        accountName: user.email,
        issuer: TOTP_ISSUER,
      }),
      issuer: TOTP_ISSUER,
      email: user.email,
    },
  });
};

const enableTotp = async (req, res) => {
  const { code } = req.body;
  if (!code) {
    return res.status(400).json({ message: "Ma TOTP la bat buoc" });
  }

  const user = await User.findById(req.user.id);
  if (!user || !user.totpTempSecret) {
    return res.status(400).json({ message: "Ban chua bat dau thiet lap TOTP" });
  }

  const valid = verifyTotp({
    secret: user.totpTempSecret,
    token: code,
  });

  if (!valid) {
    return res.status(400).json({ message: "Ma TOTP khong hop le" });
  }

  user.totpSecret = user.totpTempSecret;
  user.totpTempSecret = null;
  user.totpEnabled = true;
  await user.save();

  res.json({
    message: "Bat TOTP thanh cong",
    data: {
      totpEnabled: true,
    },
  });
};

const disableTotp = async (req, res) => {
  const { code } = req.body;
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ message: "Nguoi dung khong ton tai" });
  }

  if (!user.totpEnabled || !user.totpSecret) {
    return res.status(400).json({ message: "TOTP chua duoc bat" });
  }

  if (!code) {
    return res.status(400).json({ message: "Ma TOTP la bat buoc" });
  }

  const valid = verifyTotp({
    secret: user.totpSecret,
    token: code,
  });

  if (!valid) {
    return res.status(400).json({ message: "Ma TOTP khong hop le" });
  }

  user.totpEnabled = false;
  user.totpSecret = null;
  user.totpTempSecret = null;
  await user.save();

  res.json({
    message: "Tat TOTP thanh cong",
    data: {
      totpEnabled: false,
    },
  });
};

const forgotPassword = async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: "Email la bat buoc" });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    return res.json({
      message:
        "Neu email ton tai trong he thong, ma xac thuc da duoc gui. Vui long kiem tra hop thu.",
    });
  }

  const code = generateCode();
  user.resetPasswordCode = code;
  user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;
  await user.save();

  const emailResult = await emailService.sendResetCode({
    to: user.email,
    displayName: user.displayName,
    code,
  });

  const response = {
    message:
      "Ma xac thuc da duoc gui den email cua ban. Ma co hieu luc trong 15 phut.",
  };

  if (emailResult?.usedTestMailbox) {
    response.debugResetCode = code;
    response.debugPreviewUrl = emailResult.previewUrl;
    response.debugMessage =
      "SMTP chua duoc cau hinh. Ma dang duoc gui qua hop thu test va log terminal.";
  }

  res.json(response);
};

const resetPassword = async (req, res) => {
  const { email, code, newPassword } = req.body;
  if (!email || !code || !newPassword) {
    return res.status(400).json({
      message: "Email, ma xac thuc va mat khau moi la bat buoc",
    });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({
    email: normalizedEmail,
    resetPasswordCode: code,
  });

  if (!user || !user.resetPasswordExpires) {
    return res.status(400).json({ message: "Ma xac thuc khong hop le" });
  }

  if (user.resetPasswordExpires.getTime() < Date.now()) {
    return res.status(400).json({ message: "Ma xac thuc da het han" });
  }

  user.password = newPassword;
  user.resetPasswordCode = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  res.json(await issueAuthTokens(user));
};

module.exports = {
  login,
  verifyMfa,
  register,
  refreshAccessToken,
  logout,
  me,
  updateProfile,
  changePassword,
  getTotpSetup,
  enableTotp,
  disableTotp,
  forgotPassword,
  resetPassword,
};
