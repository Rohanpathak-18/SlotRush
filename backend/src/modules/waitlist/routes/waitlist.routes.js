const express = require('express');
const { authenticate, requireDatabase } = require('../../../middleware/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const controller = require('../controllers/waitlist.controller');

const router = express.Router();
router.use(requireDatabase, authenticate);
router.get('/', asyncHandler(controller.list));
router.post('/', asyncHandler(controller.join));
router.delete('/:entryId', asyncHandler(controller.leave));

module.exports = router;
