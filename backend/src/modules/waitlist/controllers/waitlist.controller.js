const ApiResponse = require('../../../utils/ApiResponse');
const service = require('../services/waitlist.service');

async function join(request, response) {
  const entry = await service.joinWaitlist({
    userId: request.user.id,
    eventId: request.body?.eventId,
    quantity: request.body?.quantity ?? 1,
  });
  response.status(201).json(new ApiResponse(201, { entry }, 'Joined the waitlist'));
}

async function list(request, response) {
  const entries = await service.listWaitlist(request.user.id);
  response.status(200).json(new ApiResponse(200, { entries }, 'Waitlist entries retrieved'));
}

async function leave(request, response) {
  const entry = await service.leaveWaitlist({
    userId: request.user.id,
    entryId: request.params.entryId,
  });
  response.status(200).json(new ApiResponse(200, { entry }, 'Left the waitlist'));
}

module.exports = { join, leave, list };
