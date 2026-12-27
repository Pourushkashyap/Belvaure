import { hashToken } from "../model/User.js";

export const cookieOptions = () => {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    // Render (API) and Vercel (frontend) are different sites in production, so
    // Lax cookies would not be sent on cross-site fetch POSTs. None+Secure is
    // required there; the CORS origin allow-list remains the CSRF defence.
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  };
};

export async function issueTokens(user) {
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();
  user.refreshToken = hashToken(refreshToken);
  await user.save({ validateBeforeSave: false });
  return { accessToken, refreshToken };
}

export function setTokenCookies(res, { accessToken, refreshToken }) {
  res
    .cookie("accessToken", accessToken, { ...cookieOptions(), maxAge: 15 * 60 * 1000 })
    .cookie("refreshToken", refreshToken, { ...cookieOptions(), maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export function clearTokenCookies(res) {
  res.clearCookie("accessToken", cookieOptions()).clearCookie("refreshToken", cookieOptions());
}

export function safeUser(user) {
  if (!user) return null;
  const obj = typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.refreshToken;
  delete obj.passwordResetTokenHash;
  delete obj.passwordResetExpires;
  return obj;
}
