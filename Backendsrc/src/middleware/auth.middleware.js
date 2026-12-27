import jwt from "jsonwebtoken";
import { User } from "../model/User.js";
import { ApiError } from "../utils/Apierror.js";
import { asyncHandler } from "../utils/Asynchandler.js";

const extractToken = (req) => {
  if (req.cookies?.accessToken) return req.cookies.accessToken;
  const header = req.header("Authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7) : "";
};

export const verifyJWT = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) throw new ApiError(401, "Authentication required");

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired access token");
  }

  const user = await User.findById(decoded._id || decoded.id).select(
    "-password -refreshToken -passwordResetTokenHash -passwordResetExpires"
  );
  if (!user || !user.isActive) throw new ApiError(401, "Invalid access token");

  req.user = user;
  next();
});

// For session probes (GET /users/me): never throws — req.user is null when
// there is no valid session, so guests don't generate 401+refresh spam.
export const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) { req.user = null; return next(); }
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    req.user =
      (await User.findById(decoded._id || decoded.id).select(
        "-password -refreshToken -passwordResetTokenHash -passwordResetExpires"
      )) || null;
    if (req.user && !req.user.isActive) req.user = null;
  } catch {
    req.user = null;
  }
  next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin")
    return next(new ApiError(403, "Admin access required"));
  next();
};
