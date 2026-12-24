import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(_req, _res, next) {
  next(new ApiError(404, 'Route not found'));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Mongoose duplicate key error (e.g. unique email)
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      error: `A record with this ${field} already exists`,
    });
  }

  // Mongoose invalid ObjectId cast
  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid identifier for ${err.path}`,
    });
  }

  console.error('Unhandled server error:', err);

  return res.status(500).json({
    error: 'Internal server error',
    ...(env.NODE_ENV === 'development' ? { message: err.message } : {}),
  });
}
