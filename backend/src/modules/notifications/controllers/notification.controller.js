const ApiResponse = require('../../../utils/ApiResponse');
const service = require('../services/notification.service');

async function list(request, response) {
  const result = await service.listNotifications(request.user.id, request.query);
  response.status(200).json(new ApiResponse(200, result, 'Notifications retrieved'));
}

async function markRead(request, response) {
  const notification = await service.markRead({
    userId: request.user.id,
    notificationId: request.params.notificationId,
  });
  response.status(200).json(new ApiResponse(200, { notification }, 'Notification marked as read'));
}

async function markAllRead(request, response) {
  const updatedCount = await service.markAllRead(request.user.id);
  response.status(200).json(new ApiResponse(200, { updatedCount }, 'Notifications marked as read'));
}

module.exports = { list, markAllRead, markRead };
