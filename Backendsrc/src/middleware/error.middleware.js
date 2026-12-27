import { ApiError } from "../utils/Apierror.js";

export const errorHandler = (err, req, res, next) => {
  let error = err;
  if (!(err instanceof ApiError)) {
    const status = err.name === "CastError" ? 400 : err.code === 11000 ? 409 : err.statusCode || 500;
    error = new ApiError(status, err.message || "Internal server error");
  }
  // Log unexpected errors always (message/stack in dev, message only in prod —
  // never log request bodies or secrets). Expected ApiErrors stay quiet in prod.
  if (!(err instanceof ApiError)) {
    if (process.env.NODE_ENV === "production") console.error(`[error] ${error.statusCode} ${error.message}`);
    else console.error(err);
  } else if (process.env.NODE_ENV !== "production" && error.statusCode >= 500) {
    console.error(err);
  }

  return res.status(error.statusCode).json({
    success: false,
    statusCode: error.statusCode,
    message: error.message,
    errors: error.errors || [],
    data: null,
    ...(error.code ? { code: error.code } : {}),
  });
};

export const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    statusCode: 404,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    data: null,
  });
};
