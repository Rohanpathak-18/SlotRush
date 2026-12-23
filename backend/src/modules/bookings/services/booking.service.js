const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Event = require('../../events/models/Event');
const ApiError = require('../../../utils/ApiError');
const { invalidateEventCache } = require('../../events/services/event.service');

const DEFAULT_RESERVATION_TTL_MS = 10 * 60 * 1000;
const MAX_RESERVATION_QUANTITY = 8;

function reservationTtl() {
  const configured = Number(process.env.RESERVATION_TTL_MS);
  return Number.isSafeInteger(configured) && configured >= 60_000
    ? configured
    : DEFAULT_RESERVATION_TTL_MS;
}

function validateReservation({ eventId, quantity, idempotencyKey }) {
  if (typeof eventId !== 'string' || !mongoose.isValidObjectId(eventId)) {
    throw new ApiError(400, 'A valid event is required');
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_RESERVATION_QUANTITY) {
    throw new ApiError(400, `You can reserve between 1 and ${MAX_RESERVATION_QUANTITY} spots`);
  }
  if (typeof idempotencyKey !== 'string' || !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
    throw new ApiError(400, 'A valid Idempotency-Key header is required');
  }
}

function createBookingReference() {
  const time = Date.now().toString(36).toUpperCase();
  const suffix = randomBytes(5).toString('hex').toUpperCase();
  return `SR-${time}-${suffix}`;
}

async function findIdempotentBooking(userId, idempotencyKey, session) {
  let query = Booking.findOne({ user: userId, idempotencyKey }).select('+idempotencyKey');
  if (session) {
    query = query.session(session);
  }
  return query;
}

function assertSameRequest(booking, eventId, quantity) {
  if (booking.event.toString() !== eventId || booking.quantity !== quantity) {
    throw new ApiError(409, 'This Idempotency-Key was already used for a different reservation');
  }
}

async function reserveEvent({ eventId, quantity, idempotencyKey, userId }) {
  validateReservation({ eventId, quantity, idempotencyKey });

  const previous = await findIdempotentBooking(userId, idempotencyKey);
  if (previous) {
    assertSameRequest(previous, eventId, quantity);
    return previous;
  }

  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      const duplicate = await findIdempotentBooking(userId, idempotencyKey, session);
      if (duplicate) {
        assertSameRequest(duplicate, eventId, quantity);
        booking = duplicate;
        return;
      }

      const now = new Date();
      const event = await Event.findOneAndUpdate(
        {
          _id: eventId,
          status: 'published',
          startsAt: { $gt: now },
          availableSlots: { $gte: quantity },
        },
        { $inc: { availableSlots: -quantity, __v: 1 } },
        { new: true, session }
      );

      if (!event) {
        const found = await Event.findById(eventId).session(session);
        if (!found || found.status !== 'published' || found.startsAt <= now) {
          throw new ApiError(404, 'Event is not available for reservation');
        }
        throw new ApiError(409, 'There are not enough spots available');
      }

      const expiresAt = new Date(
        Math.min(now.getTime() + reservationTtl(), event.startsAt.getTime())
      );
      const [created] = await Booking.create(
        [
          {
            bookingReference: createBookingReference(),
            user: userId,
            event: event._id,
            eventSnapshot: {
              title: event.title,
              startsAt: event.startsAt,
              venue: event.location.venue,
              city: event.location.city,
              priceAmount: event.priceAmount,
              currency: event.currency,
            },
            quantity,
            totalAmount: event.priceAmount * quantity,
            currency: event.currency,
            status: 'reserved',
            idempotencyKey,
            expiresAt,
          },
        ],
        { session }
      );
      booking = created;
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicate = await findIdempotentBooking(userId, idempotencyKey);
      if (duplicate) {
        assertSameRequest(duplicate, eventId, quantity);
        booking = duplicate;
      } else {
        throw error;
      }
    } else {
      throw error;
    }
  } finally {
    await session.endSession();
  }

  await invalidateEventCache();
  await emitAvailability(booking.event);
  return booking;
}

async function emitAvailability(eventId) {
  if (!global.slotRushIo) return;
  const event = await Event.findById(eventId).select('_id availableSlots').lean();
  if (event) {
    global.slotRushIo?.emit('event:availability', {
      eventId: event._id.toString(),
      availableSlots: event.availableSlots,
    });
  }
}

async function promoteWaitingUsers(eventId) {
  if (mongoose.connection.readyState !== 1) return;
  const { promoteWaitlist } = require('../../waitlist/services/waitlist.service');
  await promoteWaitlist(eventId.toString());
}

async function cancelReservation({ bookingId, userId }) {
  if (!mongoose.isValidObjectId(bookingId)) {
    throw new ApiError(400, 'A valid booking is required');
  }

  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      const current = await Booking.findOne({ _id: bookingId, user: userId }).session(session);
      if (!current) {
        throw new ApiError(404, 'Booking not found');
      }
      if (current.status === 'cancelled') {
        booking = current;
        return;
      }
      if (current.status !== 'reserved') {
        throw new ApiError(409, 'Only active reservations can be cancelled');
      }

      booking = await Booking.findOneAndUpdate(
        { _id: bookingId, user: userId, status: 'reserved' },
        { $set: { status: 'cancelled' } },
        { new: true, session }
      );
      if (!booking) {
        throw new ApiError(409, 'This reservation has already changed');
      }

      await Event.updateOne(
        { _id: booking.event },
        { $inc: { availableSlots: booking.quantity, __v: 1 } },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  if (booking.status === 'cancelled') {
    await invalidateEventCache();
    if (mongoose.connection.readyState === 1) {
      const { cancelWaitlistBooking } = require('../../waitlist/services/waitlist.service');
      await cancelWaitlistBooking(booking._id);
    }
    await promoteWaitingUsers(booking.event);
    await emitAvailability(booking.event);
  }
  return booking;
}

async function getBooking(bookingId, userId) {
  if (!mongoose.isValidObjectId(bookingId)) {
    throw new ApiError(400, 'A valid booking is required');
  }

  const booking = await Booking.findOne({ _id: bookingId, user: userId });
  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }
  return booking;
}

async function listBookings(userId, query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  const filter = { user: userId };
  if (['reserved', 'confirmed', 'cancelled', 'expired', 'failed'].includes(query.status)) {
    filter.status = query.status;
  }

  const [items, totalItems] = await Promise.all([
    Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Booking.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  };
}

async function listAdminBookings(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 25));
  const filter = {};
  if (['reserved', 'confirmed', 'cancelled', 'expired', 'failed'].includes(query.status)) {
    filter.status = query.status;
  }
  if (typeof query.q === 'string' && query.q.trim()) {
    filter.bookingReference = {
      $regex: query.q
        .trim()
        .slice(0, 40)
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      $options: 'i',
    };
  }
  const [items, totalItems] = await Promise.all([
    Booking.find(filter)
      .populate('user', 'name email')
      .populate('event', 'title startsAt')
      .populate('paymentId', 'status amount currency razorpayPaymentId')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Booking.countDocuments(filter),
  ]);
  return {
    items,
    pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  };
}

async function expireReservations({ now = new Date(), limit = 100 } = {}) {
  const candidates = await Booking.find({ status: 'reserved', expiresAt: { $lte: now } })
    .select('_id')
    .limit(Math.min(500, Math.max(1, limit)))
    .lean();
  let expiredCount = 0;
  const releasedEventIds = new Set();

  for (const candidate of candidates) {
    const session = await mongoose.startSession();
    let wasExpired = false;
    try {
      await session.withTransaction(async () => {
        wasExpired = false;
        const booking = await Booking.findOneAndUpdate(
          { _id: candidate._id, status: 'reserved', expiresAt: { $lte: now } },
          { $set: { status: 'expired' } },
          { new: true, session }
        );
        if (!booking) {
          return;
        }

        await Event.updateOne(
          { _id: booking.event },
          { $inc: { availableSlots: booking.quantity, __v: 1 } },
          { session }
        );
        wasExpired = true;
        releasedEventIds.add(booking.event.toString());
      });
      if (wasExpired) {
        expiredCount += 1;
      }
    } finally {
      await session.endSession();
    }
  }

  if (expiredCount) {
    await invalidateEventCache();
    for (const eventId of releasedEventIds) {
      await promoteWaitingUsers(eventId);
      await emitAvailability(eventId);
    }
  }
  return expiredCount;
}

async function confirmPaidReservation({ bookingId, userId, paymentId, session }) {
  const booking = await Booking.findOneAndUpdate(
    { _id: bookingId, user: userId, status: 'reserved', expiresAt: { $gt: new Date() } },
    { $set: { status: 'confirmed', paymentId } },
    { new: true, session }
  );
  if (!booking) {
    throw new ApiError(409, 'Reservation expired or is no longer active');
  }
  return booking;
}

async function failPaymentReservation({ bookingId, userId, session }) {
  if (!session) {
    throw new Error(
      'A MongoDB transaction session is required to release a failed payment reservation'
    );
  }

  const booking = await Booking.findOneAndUpdate(
    { _id: bookingId, user: userId, status: 'reserved' },
    { $set: { status: 'failed' } },
    { new: true, session }
  );
  if (!booking) {
    return null;
  }

  await Event.updateOne(
    { _id: booking.event },
    { $inc: { availableSlots: booking.quantity, __v: 1 } },
    { session }
  );
  return booking;
}

module.exports = {
  cancelReservation,
  confirmPaidReservation,
  expireReservations,
  failPaymentReservation,
  getBooking,
  listBookings,
  listAdminBookings,
  reserveEvent,
};
