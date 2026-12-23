const express = require('express');
const {
  authenticate,
  authorizeRoles,
  requireDatabase,
} = require('../../../middleware/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const controller = require('../controllers/analytics.controller');

const router = express.Router();
router.use(requireDatabase, authenticate, authorizeRoles('admin'));
router.get('/overview', asyncHandler(controller.overview));

module.exports = router;
