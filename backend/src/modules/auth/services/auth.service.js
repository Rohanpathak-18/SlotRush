const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../../users/models/User');
const ApiError = require('../../../utils/ApiError');

const TOKEN_LIFETIME_SECONDS = 60 * 60 * 24;

function normalizeCredentials({ name, email, password }, includeName = false) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const normalizedPassword = typeof password === 'string' ? password : '';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
    throw new ApiError(400, 'Enter a valid email address');
  }

  if (normalizedPassword.length < 8 || normalizedPassword.length > 128) {
    throw new ApiError(400, 'Password must be between 8 and 128 characters');
  }

  if (!includeName) {
    return { email: normalizedEmail, password: normalizedPassword };
  }

  const normalizedName = typeof name === 'string' ? name.trim() : '';
  if (normalizedName.length < 2 || normalizedName.length > 80) {
    throw new ApiError(400, 'Name must be between 2 and 80 characters');
  }

  return { name: normalizedName, email: normalizedEmail, password: normalizedPassword };
}

function createAccessToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign({ sub: user.id, role: user.role }, secret, {
    expiresIn: TOKEN_LIFETIME_SECONDS,
    issuer: 'slotrush-api',
    audience: 'slotrush-web',
  });
}

async function registerUser(input) {
  const credentials = normalizeCredentials(input, true);
  const user = new User(credentials);

  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, 'An account with this email already exists');
    }

    throw error;
  }

  return { user, token: createAccessToken(user) };
}

async function loginUser(input) {
  const credentials = normalizeCredentials(input);
  const user = await User.findOne({ email: credentials.email }).select('+password');
  const passwordMatches = user && (await bcrypt.compare(credentials.password, user.password));

  if (!passwordMatches) {
    throw new ApiError(401, 'Email or password is incorrect');
  }

  return { user, token: createAccessToken(user) };
}

module.exports = {
  createAccessToken,
  loginUser,
  normalizeCredentials,
  registerUser,
  TOKEN_LIFETIME_SECONDS,
};
