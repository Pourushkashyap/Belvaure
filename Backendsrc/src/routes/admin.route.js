import { Router } from "express";
import { getDashboardStats, listUsers, updateUserAdmin } from "../controllers/admin.controller.js";
import { subscribeNewsletter, submitContact } from "../controllers/support.controller.js";
import { verifyJWT, requireAdmin } from "../middleware/auth.middleware.js";

export const adminRouter = Router();
adminRouter.use(verifyJWT, requireAdmin);
adminRouter.get("/stats", getDashboardStats);
adminRouter.get("/users", listUsers);
adminRouter.patch("/users/:id", updateUserAdmin);

export const supportRouter = Router();
supportRouter.post("/newsletter", subscribeNewsletter);
supportRouter.post("/contact", submitContact);
