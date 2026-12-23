const ApiResponse = require('../../../utils/ApiResponse');
const authService = require('../services/auth.service');

const COOKIE_NAME = 'slotrush_token';

function cookieOptions() {
  const sameSite = (process.env.AUTH_COOKIE_SAME_SITE || 'lax').toLowerCase();
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    path: '/',
    maxAge: authService.TOKEN_LIFETIME_SECONDS * 1000,
  };
}

function sendAuthenticated(response, result, statusCode, message) {
  response.cookie(COOKIE_NAME, result.token, cookieOptions());
  response.status(statusCode).json(new ApiResponse(statusCode, { user: result.user }, message));
}

async function register(request, response) {
  const result = await authService.registerUser(request.body || {});
  sendAuthenticated(response, result, 201, 'Account created');
}

async function login(request, response) {
  const result = await authService.loginUser(request.body || {});
  sendAuthenticated(response, result, 200, 'Signed in');
}

function logout(_request, response) {
  const { httpOnly, secure, sameSite, path } = cookieOptions();
  response.clearCookie(COOKIE_NAME, { httpOnly, secure, sameSite, path });
  response.status(200).json(new ApiResponse(200, null, 'Signed out'));
}

function currentUser(request, response) {
  response.status(200).json(new ApiResponse(200, { user: request.user }, 'Current user'));
}

module.exports = { currentUser, login, logout, register };
