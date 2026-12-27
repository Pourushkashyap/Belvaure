import { Router } from "express";
import {
  register, login, logout, refresh, me, updateProfile, changePassword, forgotPassword, resetPassword,
} from "../controllers/auth.controller.js";
import { verifyJWT, optionalAuth } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema,
  changePasswordSchema, updateProfileSchema,
} from "../validators/auth.validator.js";

const router = Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.post("/refresh", refresh);
router.post("/forgot-password", validate(forgotPasswordSchema), forgotPassword);
router.post("/reset-password", validate(resetPasswordSchema), resetPassword);
router.post("/logout", verifyJWT, logout);
// Session probe: 200 with { user: null } for guests (see optionalAuth).
router.get("/me", optionalAuth, me);
router.patch("/me", verifyJWT, validate(updateProfileSchema), updateProfile);
router.post("/change-password", verifyJWT, validate(changePasswordSchema), changePassword);

export default router;
