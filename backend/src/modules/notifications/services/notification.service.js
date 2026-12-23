const Notification = require('../models/Notification');
const ApiError = require('../../../utils/ApiError');

async function createNotification({ userId, type, title, message, data = {} }) {
  const notification = await Notification.create({ user: userId, type, title, message, data });
  const notificationData = notification.toJSON();
  const { emitNotification, publishNotification } = require('../../../queues');
  const queued = await publishNotification(notificationData);
  if (!queued) emitNotification(notificationData);
  return notification;
}

async function listNotifications(userId, query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const filter = { user: userId };
  if (query.unread === 'true') filter.readAt = null;
  const [items, totalItems, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: userId, readAt: null }),
  ]);
  return { items, unreadCount, pagination: { page, limit, totalItems } };
}

async function markRead({ userId, notificationId }) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notification) throw new ApiError(404, 'Notification not found');
  return notification;
}

async function markAllRead(userId) {
  const result = await Notification.updateMany(
    { user: userId, readAt: null },
    { $set: { readAt: new Date() } }
  );
  return result.modifiedCount;
}

module.exports = { createNotification, listNotifications, markAllRead, markRead };
