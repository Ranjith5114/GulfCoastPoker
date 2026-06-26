const success = (res, data, statusCode = 200, meta = {}) => {
  const body = { success: true, data };
  if (Object.keys(meta).length) body.meta = meta;
  return res.status(statusCode).json(body);
};

const created = (res, data) => success(res, data, 201);

const paginated = (res, data, { page, limit, total }) =>
  success(res, data, 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    hasNext: page * limit < total,
  });

const error = (res, message, statusCode = 500, details = null) => {
  const body = { success: false, error: { message } };
  if (details) body.error.details = details;
  return res.status(statusCode).json(body);
};

const notFound = (res, resource = 'Resource') =>
  error(res, `${resource} not found`, 404);

const unauthorized = (res, message = 'Unauthorized') =>
  error(res, message, 401);

const forbidden = (res, message = 'Forbidden') =>
  error(res, message, 403);

const badRequest = (res, message, details = null) =>
  error(res, message, 400, details);

const validationError = (res, errors) =>
  badRequest(res, 'Validation failed', errors.map(e => ({ field: e.path, message: e.msg })));

module.exports = { success, created, paginated, error, notFound, unauthorized, forbidden, badRequest, validationError };
