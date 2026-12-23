const express = require('express');
const { authenticate, requireDatabase } = require('../../../middleware/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const controller = require('../controllers/auth.controller');
const { authLimiter } = require('../../../middleware/rateLimit.middleware');

const router = express.Router();

router.post('/register', requireDatabase, authLimiter, asyncHandler(controller.register));
router.post('/login', requireDatabase, authLimiter, asyncHandler(controller.login));
router.post('/logout', asyncHandler(controller.logout));
router.get('/me', requireDatabase, authenticate, asyncHandler(controller.currentUser));

module.exports = router;
