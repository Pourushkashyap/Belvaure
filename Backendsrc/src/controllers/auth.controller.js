import jwt from "jsonwebtoken";
import crypto from "crypto";
import { User, hashToken } from "../model/User.js";
import { ApiError } from "../utils/Apierror.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { asyncHandler } from "../utils/Asynchandler.js";
import { issueTokens, setTokenCookies, clearTokenCookies, safeUser } from "../services/token.service.js";
import { sendMail, mailConfigured } from "../services/mail.service.js";

const register = asyncHandler(async (req, res) => {
  const { username, fullName = "", email, password } = req.body;
  const existing = await User.findOne({ $or: [{ username }, { email }] });
  if (existing) throw new ApiError(409, "User with this username or email already exists");

  const user = await User.create({ username, fullName, email, password });
  const { accessToken, refreshToken } = await issueTokens(user);
  setTokenCookies(res, { accessToken, refreshToken });
  return res
    .status(201)
    .json(new ApiResponse(201, { user: safeUser(user) }, "User registered successfully"));
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select("+password");
  if (!user) throw new ApiError(404, "Invalid email or password");
  if (!user.isActive) throw new ApiError(403, "This account has been deactivated");
  const ok = await user.isPasswordCorrect(password);
  if (!ok) throw new ApiError(401, "Invalid email or password");

  const { accessToken, refreshToken } = await issueTokens(user);
  setTokenCookies(res, { accessToken, refreshToken });
  return res
    .status(200)
    .json(new ApiResponse(200, { user: safeUser(user) }, "Logged in successfully"));
});

const logout = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { $unset: { refreshToken: 1 } });
  clearTokenCookies(res);
  return res.status(200).json(new ApiResponse(200, {}, "Logged out successfully"));
});

const refresh = asyncHandler(async (req, res) => {
  const incoming =
    req.cookies?.refreshToken ||
    (req.header("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!incoming) throw new ApiError(401, "Refresh token required");

  let decoded;
  try {
    decoded = jwt.verify(incoming, process.env.REFRESH_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired refresh token");
  }
  const user = await User.findById(decoded._id).select("+refreshToken");
  if (!user || !user.refreshToken || user.refreshToken !== hashToken(incoming))
    throw new ApiError(401, "Refresh token revoked or invalid");

  // Rotation: the presented refresh token is single-use.
  const { accessToken, refreshToken } = await issueTokens(user);
  setTokenCookies(res, { accessToken, refreshToken });
  return res.status(200).json(new ApiResponse(200, { user: safeUser(user) }, "Access token refreshed"));
});

const me = asyncHandler(async (req, res) => {
  return res.status(200).json(new ApiResponse(200, { user: safeUser(req.user) }, "Current user"));
});

const updateProfile = asyncHandler(async (req, res) => {
  const updates = {};
  for (const key of ["fullName", "username", "phone"])
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  if (updates.username) {
    const clash = await User.findOne({ username: updates.username, _id: { $ne: req.user._id } });
    if (clash) throw new ApiError(409, "Username already taken");
  }
  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
  return res.status(200).json(new ApiResponse(200, { user: safeUser(user) }, "Profile updated"));
});

const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+password");
  const ok = await user.isPasswordCorrect(req.body.currentPassword);
  if (!ok) throw new ApiError(401, "Current password is incorrect");
  user.password = req.body.newPassword;
  await user.save();
  // Revoke existing refresh tokens after a password change.
  await User.findByIdAndUpdate(user._id, { $unset: { refreshToken: 1 } });
  clearTokenCookies(res);
  return res.status(200).json(new ApiResponse(200, {}, "Password changed. Please log in again."));
});

const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  // Always respond the same way to avoid account enumeration.
  const response = { messageSent: true };
  if (!user) return res.status(200).json(new ApiResponse(200, response, "If the account exists, a reset link has been sent"));

  const rawToken = crypto.randomBytes(32).toString("hex");
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const base = process.env.FRONTEND_URL || "http://localhost:5173";
  const resetUrl = `${base}/login?mode=reset&token=${rawToken}`;
  const mailed = await sendMail({
    to: user.email,
    subject: "Reset your Balvaure password",
    text: `Reset your password (valid 15 minutes): ${resetUrl}`,
  }).catch(() => false);

  // Development convenience only: when no mail server is configured and we are
  // not in production, surface the link so the flow remains testable.
  if (!mailed && !mailConfigured && process.env.NODE_ENV !== "production") {
    response.devResetUrl = resetUrl;
    response.devResetToken = rawToken;
  }
  return res.status(200).json(new ApiResponse(200, response, "If the account exists, a reset link has been sent"));
});

const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    passwordResetTokenHash: hashToken(req.body.token),
    passwordResetExpires: { $gt: new Date() },
  }).select("+passwordResetTokenHash +passwordResetExpires");
  if (!user) throw new ApiError(400, "Reset token is invalid or expired");
  user.password = req.body.password;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  await User.findByIdAndUpdate(user._id, { $unset: { refreshToken: 1 } });
  return res.status(200).json(new ApiResponse(200, {}, "Password reset successfully"));
});

export {
  register, login, logout, refresh, me, updateProfile,
  changePassword, forgotPassword, resetPassword,
};
