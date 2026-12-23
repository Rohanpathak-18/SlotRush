const express = require('express');
const { authenticate, requireDatabase } = require('../../../middleware/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const controller = require('../controllers/notification.controller');

const router = express.Router();
router.use(requireDatabase, authenticate);
router.get('/', asyncHandler(controller.list));
router.post('/read-all', asyncHandler(controller.markAllRead));
router.post('/:notificationId/read', asyncHandler(controller.markRead));

module.exports = router;
