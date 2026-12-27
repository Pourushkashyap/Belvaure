import multer from "multer";
import { ApiError } from "../utils/Apierror.js";
import { MAX_IMAGE_BYTES } from "../constant.js";

export const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 6 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new ApiError(400, "Only image files are allowed"));
  },
}).array("images", 6);
