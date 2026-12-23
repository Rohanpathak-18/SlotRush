const express = require('express');
const {
  authenticate,
  authorizeRoles,
  requireDatabase,
} = require('../../../middleware/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const controller = require('../controllers/user.controller');

const router = express.Router();
router.use(requireDatabase, authenticate, authorizeRoles('admin'));
router.get('/', asyncHandler(controller.list));
router.patch('/:userId/role', asyncHandler(controller.updateRole));

module.exports = router;
