import { Router } from "express";
import {
  listProducts, getProduct, relatedProducts, searchSuggestions,
  createProduct, updateProduct, deleteProduct, uploadProductImages, deleteProductImage,
} from "../controllers/product.controller.js";
import { verifyJWT, requireAdmin } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { productSchema } from "../validators/product.validator.js";
import { uploadImages } from "../middleware/upload.middleware.js";

const router = Router();

router.get("/", listProducts);
router.get("/suggestions", searchSuggestions);
router.get("/:id/related", relatedProducts);
router.get("/:id", getProduct);

router.post("/", verifyJWT, requireAdmin, validate(productSchema), createProduct);
router.put("/:id", verifyJWT, requireAdmin, validate(productSchema), updateProduct);
router.delete("/:id", verifyJWT, requireAdmin, deleteProduct);
router.post("/upload-images", verifyJWT, requireAdmin, uploadImages, uploadProductImages);
router.delete("/images", verifyJWT, requireAdmin, deleteProductImage);

export default router;
