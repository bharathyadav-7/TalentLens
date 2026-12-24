import { ApiError } from '../utils/ApiError.js';

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, 'You do not have permission to access this resource')
      );
    }
    next();
  };
}

export function requireSelfParam(paramName = 'userId') {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (req.user._id.toString() !== req.params[paramName]) {
      return next(
        new ApiError(403, 'You can only access your own resource')
      );
    }
    next();
  };
}
