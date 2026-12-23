jest.mock('../src/modules/events/models/Event', () => ({
  create: jest.fn(),
  countDocuments: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

const Event = require('../src/modules/events/models/Event');
const eventService = require('../src/modules/events/services/event.service');

function eventInput(overrides = {}) {
  return {
    title: 'Evening jazz session',
    description: 'An intimate live jazz set in the city centre.',
    category: 'music',
    location: { venue: 'Blue Room', city: 'Pune' },
    startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    totalSlots: 80,
    priceAmount: 125000,
    ...overrides,
  };
}

describe('event service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('normalizes event fields and initializes a draft', () => {
    const event = eventService.normalizeEvent(eventInput({ title: '  Evening jazz session  ' }));

    expect(event.title).toBe('Evening jazz session');
    expect(event.currency).toBe('INR');
    expect(event.status).toBe('draft');
    expect(event.imageUrls).toEqual([]);
  });

  test('rejects invalid categories and inventory values', () => {
    expect(() => eventService.normalizeEvent(eventInput({ category: 'made-up' }))).toThrow(
      'Choose a valid event category'
    );
    expect(() => eventService.normalizeEvent(eventInput({ totalSlots: 0 }))).toThrow(
      'Total slots must be a whole number between 1 and 1000000'
    );
  });

  test('builds safe search and pagination filters', () => {
    const filter = eventService.buildPublicFilter({
      category: 'music',
      city: 'Pune.*',
      q: 'jazz',
    });

    expect(filter.status).toBe('published');
    expect(filter.category).toBe('music');
    expect(filter['location.city']).toEqual({ $regex: 'Pune\\.\\*', $options: 'i' });
    expect(filter.$text).toEqual({ $search: 'jazz' });
  });

  test('returns event results with bounded pagination metadata', async () => {
    const query = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue([{ title: 'Evening jazz session' }]),
    };
    Event.find.mockReturnValue(query);
    Event.countDocuments.mockResolvedValue(61);

    const result = await eventService.listPublicEvents({ page: '2', limit: '200' });

    expect(query.skip).toHaveBeenCalledWith(50);
    expect(query.limit).toHaveBeenCalledWith(50);
    expect(result.pagination).toEqual({ page: 2, limit: 50, totalItems: 61, totalPages: 2 });
  });

  test('preserves existing reservations when an admin changes total capacity', async () => {
    Event.findById.mockResolvedValue({
      totalSlots: 10,
      availableSlots: 4,
      startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      endsAt: null,
      __v: 7,
    });
    Event.findOneAndUpdate.mockResolvedValue({ totalSlots: 8, availableSlots: 2 });

    await eventService.updateEvent('event-id', { totalSlots: 8 });

    expect(Event.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'event-id', __v: 7 },
      { $set: { totalSlots: 8, availableSlots: 2 }, $inc: { __v: 1 } },
      { new: true, runValidators: true }
    );
  });

  test('does not allow capacity to drop below the number already reserved', async () => {
    Event.findById.mockResolvedValue({ totalSlots: 10, availableSlots: 4, __v: 2 });

    await expect(eventService.updateEvent('event-id', { totalSlots: 5 })).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
