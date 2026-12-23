const express = require('express');
const {
  authenticate,
  authorizeRoles,
  requireDatabase,
} = require('../../../middleware/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const controller = require('../controllers/event.controller');

const router = express.Router();
const requireAdmin = [authenticate, authorizeRoles('admin')];

router.get('/', requireDatabase, asyncHandler(controller.listPublic));
router.get('/admin', requireDatabase, ...requireAdmin, asyncHandler(controller.listAdmin));
router.get('/admin/:eventId', requireDatabase, ...requireAdmin, asyncHandler(controller.getAdmin));
router.post('/', requireDatabase, ...requireAdmin, asyncHandler(controller.create));
router.patch('/:eventId', requireDatabase, ...requireAdmin, asyncHandler(controller.update));
router.delete('/:eventId', requireDatabase, ...requireAdmin, asyncHandler(controller.cancel));
router.get('/:eventId', requireDatabase, asyncHandler(controller.getPublic));

module.exports = router;
