const jwt = require('jsonwebtoken');
const User = require('../modules/users/models/User');
const ApiError = require('../utils/ApiError');

async function authenticate(request, _response, next) {
  try {
    const authorization = request.get('authorization');
    const bearerToken = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null;
    const token = request.cookies?.slotrush_token || bearerToken;

    if (!token) {
      throw new ApiError(401, 'Authentication is required');
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'slotrush-api',
      audience: 'slotrush-web',
    });
    const user = await User.findById(payload.sub);

    if (!user) {
      throw new ApiError(401, 'Authentication is no longer valid');
    }

    request.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      next(new ApiError(401, 'Authentication is no longer valid'));
      return;
    }

    next(error);
  }
}

function authorizeRoles(...roles) {
  return function roleAuthorization(request, _response, next) {
    if (!request.user) {
      next(new ApiError(401, 'Authentication is required'));
      return;
    }

    if (!roles.includes(request.user.role)) {
      next(new ApiError(403, 'You do not have permission to access this resource'));
      return;
    }

    next();
  };
}

function requireDatabase(_request, _response, next) {
  if (_request.app.locals.dependencies?.database !== 'connected') {
    next(new ApiError(503, 'Service is temporarily unavailable'));
    return;
  }

  next();
}

module.exports = { authenticate, authorizeRoles, requireDatabase };
