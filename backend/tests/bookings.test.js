jest.mock('../src/modules/bookings/models/Booking', () => ({
  countDocuments: jest.fn(),
  create: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

jest.mock('../src/modules/events/models/Event', () => ({
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
  updateOne: jest.fn(),
}));

const mongoose = require('mongoose');
const Booking = require('../src/modules/bookings/models/Booking');
const Event = require('../src/modules/events/models/Event');
const bookingService = require('../src/modules/bookings/services/booking.service');

function queryFor(value) {
  const promise = Promise.resolve(value);
  return {
    select: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    session: jest.fn(() => promise),
    then: promise.then.bind(promise),
  };
}

function fakeSession() {
  return {
    withTransaction: jest.fn(async (work) => work()),
    endSession: jest.fn().mockResolvedValue(undefined),
  };
}

describe('booking service', () => {
  let session;

  beforeEach(() => {
    jest.clearAllMocks();
    session = fakeSession();
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('requires a valid idempotency key before starting a transaction', async () => {
    await expect(
      bookingService.reserveEvent({
        eventId: new mongoose.Types.ObjectId().toString(),
        quantity: 1,
        idempotencyKey: '',
        userId: 'user-id',
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(mongoose.startSession).not.toHaveBeenCalled();
  });

  test('returns the previous reservation for a repeated matching key', async () => {
    const eventId = new mongoose.Types.ObjectId().toString();
    const previous = {
      event: new mongoose.Types.ObjectId(eventId),
      quantity: 2,
      status: 'reserved',
    };
    Booking.findOne.mockReturnValue(queryFor(previous));

    const result = await bookingService.reserveEvent({
      eventId,
      quantity: 2,
      idempotencyKey: 'request-key-123',
      userId: 'user-id',
    });

    expect(result).toBe(previous);
    expect(mongoose.startSession).not.toHaveBeenCalled();
    expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test('rejects reusing an idempotency key for a different quantity', async () => {
    const eventId = new mongoose.Types.ObjectId().toString();
    Booking.findOne.mockReturnValue(
      queryFor({ event: new mongoose.Types.ObjectId(eventId), quantity: 1 })
    );

    await expect(
      bookingService.reserveEvent({
        eventId,
        quantity: 2,
        idempotencyKey: 'request-key-123',
        userId: 'user-id',
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  test('atomically decrements event inventory and creates a reservation', async () => {
    const eventId = new mongoose.Types.ObjectId().toString();
    const event = {
      _id: new mongoose.Types.ObjectId(eventId),
      title: 'Evening jazz session',
      startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      location: { venue: 'Blue Room', city: 'Pune' },
      priceAmount: 125000,
      currency: 'INR',
    };
    const booking = { bookingReference: 'SR-TEST', event: event._id, quantity: 2 };
    Booking.findOne.mockReturnValue(queryFor(null));
    Event.findOneAndUpdate.mockResolvedValue(event);
    Booking.create.mockResolvedValue([booking]);

    const result = await bookingService.reserveEvent({
      eventId,
      quantity: 2,
      idempotencyKey: 'request-key-123',
      userId: 'user-id',
    });

    expect(Event.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ availableSlots: { $gte: 2 }, status: 'published' }),
      { $inc: { availableSlots: -2, __v: 1 } },
      { new: true, session }
    );
    expect(Booking.create).toHaveBeenCalledWith(
      [expect.objectContaining({ quantity: 2, totalAmount: 250000, status: 'reserved' })],
      { session }
    );
    expect(result).toBe(booking);
    expect(session.endSession).toHaveBeenCalled();
  });

  test('reports sold-out events without creating a booking', async () => {
    const eventId = new mongoose.Types.ObjectId().toString();
    Booking.findOne.mockReturnValueOnce(queryFor(null)).mockReturnValueOnce(queryFor(null));
    Event.findOneAndUpdate.mockResolvedValue(null);
    Event.findById.mockReturnValue(
      queryFor({
        status: 'published',
        startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      })
    );

    await expect(
      bookingService.reserveEvent({
        eventId,
        quantity: 2,
        idempotencyKey: 'request-key-123',
        userId: 'user-id',
      })
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(Booking.create).not.toHaveBeenCalled();
  });

  test('cancels an active reservation and restores its inventory in the same transaction', async () => {
    const bookingId = new mongoose.Types.ObjectId().toString();
    const eventId = new mongoose.Types.ObjectId();
    const current = { _id: bookingId, event: eventId, quantity: 3, status: 'reserved' };
    const cancelled = { ...current, status: 'cancelled' };
    Booking.findOne.mockReturnValue(queryFor(current));
    Booking.findOneAndUpdate.mockResolvedValue(cancelled);

    const result = await bookingService.cancelReservation({ bookingId, userId: 'user-id' });

    expect(result.status).toBe('cancelled');
    expect(Event.updateOne).toHaveBeenCalledWith(
      { _id: eventId },
      { $inc: { availableSlots: 3, __v: 1 } },
      { session }
    );
    expect(session.endSession).toHaveBeenCalled();
  });

  test('expires an elapsed reservation once and restores its spots', async () => {
    const bookingId = new mongoose.Types.ObjectId();
    const eventId = new mongoose.Types.ObjectId();
    Booking.find.mockReturnValue(queryFor([{ _id: bookingId }]));
    Booking.findOneAndUpdate.mockResolvedValue({ event: eventId, quantity: 2, status: 'expired' });

    const expiredCount = await bookingService.expireReservations({ now: new Date(), limit: 10 });

    expect(expiredCount).toBe(1);
    expect(Event.updateOne).toHaveBeenCalledWith(
      { _id: eventId },
      { $inc: { availableSlots: 2, __v: 1 } },
      { session }
    );
  });

  test('only lets the owner cancel an active reservation', async () => {
    const bookingId = new mongoose.Types.ObjectId().toString();
    Booking.findOne.mockReturnValue(queryFor({ status: 'confirmed' }));

    await expect(
      bookingService.cancelReservation({ bookingId, userId: 'user-id' })
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(Event.updateOne).not.toHaveBeenCalled();
  });
});
