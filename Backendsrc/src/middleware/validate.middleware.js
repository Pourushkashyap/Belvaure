import { ApiError } from "../utils/Apierror.js";

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });
  if (!result.success) {
    const errors = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    return next(new ApiError(422, "Validation failed", errors));
  }
  req.validated = result.data;
  if (result.data.body) req.body = result.data.body;
  next();
};
