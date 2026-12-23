const express = require('express');
const {
  authenticate,
  authorizeRoles,
  requireDatabase,
} = require('../../../middleware/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const controller = require('../controllers/payment.controller');

const router = express.Router();
router.post('/webhook', asyncHandler(controller.webhook));
router.use(authenticate, requireDatabase);
router.get('/admin', authorizeRoles('admin'), asyncHandler(controller.listAdmin));
router.post('/orders', asyncHandler(controller.createOrder));
router.post('/verify', asyncHandler(controller.verify));

module.exports = router;
