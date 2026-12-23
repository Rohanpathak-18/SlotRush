const mongoose = require('mongoose');
const Event = require('../../events/models/Event');
const WaitlistEntry = require('../models/WaitlistEntry');
const bookingService = require('../../bookings/services/booking.service');
const Booking = require('../../bookings/models/Booking');
const notificationService = require('../../notifications/services/notification.service');
const ApiError = require('../../../utils/ApiError');

async function joinWaitlist({ userId, eventId, quantity = 1 }) {
  if (!mongoose.isValidObjectId(eventId)) throw new ApiError(400, 'A valid event is required');
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 8) {
    throw new ApiError(400, 'You can waitlist between 1 and 8 spots');
  }
  const event = await Event.findOne({
    _id: eventId,
    status: 'published',
    startsAt: { $gt: new Date() },
  });
  if (!event) throw new ApiError(404, 'Event is not available');
  if (event.availableSlots >= quantity)
    throw new ApiError(409, 'Spots are currently available; reserve them directly');
  const entry = await WaitlistEntry.create({ event: event._id, user: userId, quantity });
  return entry;
}

async function leaveWaitlist({ userId, entryId }) {
  const entry = await WaitlistEntry.findOneAndUpdate(
    { _id: entryId, user: userId, status: 'waiting' },
    { $set: { status: 'removed' } },
    { new: true }
  );
  if (!entry) throw new ApiError(404, 'Active waitlist entry not found');
  return entry;
}

async function listWaitlist(userId) {
  return WaitlistEntry.find({ user: userId, status: { $in: ['waiting', 'offered'] } })
    .populate('event', 'title startsAt location availableSlots')
    .populate('booking', 'bookingReference status expiresAt')
    .sort({ createdAt: 1 });
}

async function promoteWaitlist(eventId) {
  const expiredBookings = await Booking.find({
    status: { $in: ['expired', 'failed', 'cancelled'] },
    _id: {
      $in: await WaitlistEntry.find({ event: eventId, status: 'offered' }).distinct('booking'),
    },
  }).distinct('_id');
  if (expiredBookings.length) {
    await WaitlistEntry.updateMany(
      { booking: { $in: expiredBookings }, status: 'offered' },
      { $set: { status: 'waiting', booking: null, offeredAt: null } }
    );
  }
  let promoted = 0;
  for (let attempts = 0; attempts < 20; attempts += 1) {
    const event = await Event.findOne({
      _id: eventId,
      status: 'published',
      startsAt: { $gt: new Date() },
    });
    if (!event) break;
    const entry = await WaitlistEntry.findOne({ event: eventId, status: 'waiting' }).sort({
      createdAt: 1,
    });
    if (!entry || event.availableSlots < entry.quantity) break;
    const claim = await WaitlistEntry.findOneAndUpdate(
      { _id: entry._id, status: 'waiting' },
      { $set: { status: 'offered', offeredAt: new Date() } },
      { new: true }
    );
    if (!claim) continue;
    try {
      const booking = await bookingService.reserveEvent({
        eventId: eventId.toString(),
        quantity: claim.quantity,
        idempotencyKey: `waitlist-${claim.id}`,
        userId: claim.user,
      });
      await WaitlistEntry.updateOne(
        { _id: claim._id, status: 'offered' },
        { $set: { booking: booking._id } }
      );
      await notificationService.createNotification({
        userId: claim.user,
        type: 'waitlist.offer',
        title: 'A spot is available',
        message: `Your waitlist reservation for ${event.title} is ready. Complete payment before it expires.`,
        data: { eventId: event.id, bookingId: booking.id, expiresAt: booking.expiresAt },
      });
      promoted += 1;
    } catch (error) {
      await WaitlistEntry.updateOne(
        { _id: claim._id, status: 'offered' },
        { $set: { status: 'waiting', offeredAt: null } }
      );
      if (error.statusCode === 409) break;
      throw error;
    }
  }
  return promoted;
}

async function completeWaitlistBooking(bookingId) {
  await WaitlistEntry.updateOne(
    { booking: bookingId, status: 'offered' },
    { $set: { status: 'booked' } }
  );
}

async function cancelWaitlistBooking(bookingId) {
  await WaitlistEntry.updateOne(
    { booking: bookingId, status: 'offered' },
    { $set: { status: 'removed' } }
  );
}

module.exports = {
  cancelWaitlistBooking,
  completeWaitlistBooking,
  joinWaitlist,
  leaveWaitlist,
  listWaitlist,
  promoteWaitlist,
};
