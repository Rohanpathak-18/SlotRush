const ApiResponse = require('../../../utils/ApiResponse');
const eventService = require('../services/event.service');

async function listPublic(request, response) {
  const result = await eventService.listPublicEvents(request.query);
  response.status(200).json(new ApiResponse(200, result, 'Events retrieved'));
}

async function getPublic(request, response) {
  const event = await eventService.getPublicEvent(request.params.eventId);
  response.status(200).json(new ApiResponse(200, { event }, 'Event retrieved'));
}

async function listAdmin(request, response) {
  const result = await eventService.listAdminEvents(request.query);
  response.status(200).json(new ApiResponse(200, result, 'Events retrieved'));
}

async function getAdmin(request, response) {
  const event = await eventService.getAdminEvent(request.params.eventId);
  response.status(200).json(new ApiResponse(200, { event }, 'Event retrieved'));
}

async function create(request, response) {
  const event = await eventService.createEvent(request.body || {}, request.user.id);
  response.status(201).json(new ApiResponse(201, { event }, 'Event created'));
}

async function update(request, response) {
  const event = await eventService.updateEvent(request.params.eventId, request.body || {});
  response.status(200).json(new ApiResponse(200, { event }, 'Event updated'));
}

async function cancel(request, response) {
  const event = await eventService.cancelEvent(request.params.eventId);
  response.status(200).json(new ApiResponse(200, { event }, 'Event cancelled'));
}

module.exports = { cancel, create, getAdmin, getPublic, listAdmin, listPublic, update };
