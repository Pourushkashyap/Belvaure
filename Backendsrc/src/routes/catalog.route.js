import { Router } from "express";
import { categoryHandlers, brandHandlers } from "../controllers/product.controller.js";
import { verifyJWT, requireAdmin } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { categorySchema, brandSchema } from "../validators/product.validator.js";

const makeRouter = (handlers, schema) => {
  const router = Router();
  router.get("/", handlers.list);
  router.post("/", verifyJWT, requireAdmin, validate(schema), handlers.create);
  router.put("/:id", verifyJWT, requireAdmin, validate(schema), handlers.update);
  router.delete("/:id", verifyJWT, requireAdmin, handlers.remove);
  return router;
};

export const categoryRouter = makeRouter(categoryHandlers, categorySchema);
export const brandRouter = makeRouter(brandHandlers, brandSchema);
