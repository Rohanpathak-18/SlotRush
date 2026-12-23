const express = require('express');
const { authenticate, requireDatabase } = require('../../../middleware/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const controller = require('../controllers/booking.controller');

const router = express.Router();

router.use(requireDatabase, authenticate);
router.post('/', asyncHandler(controller.reserve));
router.get('/', asyncHandler(controller.list));
router.get('/:bookingId', asyncHandler(controller.get));
router.post('/:bookingId/cancel', asyncHandler(controller.cancel));

module.exports = router;
