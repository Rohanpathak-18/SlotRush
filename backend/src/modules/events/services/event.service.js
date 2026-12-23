const { createHash } = require('node:crypto');
const Event = require('../models/Event');
const ApiError = require('../../../utils/ApiError');
const { EVENT_CATEGORIES, EVENT_STATUSES } = require('../../../constants');
const { getRedisClient } = require('../../../config/redis');

const CACHE_TTL_SECONDS = 30;
const EDITABLE_FIELDS = [
  'title',
  'description',
  'category',
  'location',
  'startsAt',
  'endsAt',
  'imageUrls',
  'totalSlots',
  'priceAmount',
  'currency',
  'status',
];

function cacheKey(prefix, value) {
  const digest = createHash('sha256').update(JSON.stringify(value)).digest('hex');
  return `events:${prefix}:${digest}`;
}

async function readCache(key) {
  const redis = getRedisClient();
  if (!redis?.isReady) {
    return null;
  }

  try {
    const value = await redis.get(key);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.error('Event cache read failed:', error.message);
    return null;
  }
}

async function writeCache(key, value) {
  const redis = getRedisClient();
  if (!redis?.isReady) {
    return;
  }

  try {
    await redis.set(key, JSON.stringify(value), { EX: CACHE_TTL_SECONDS });
  } catch (error) {
    console.error('Event cache write failed:', error.message);
  }
}

async function invalidateCache() {
  const redis = getRedisClient();
  if (!redis?.isReady) {
    return;
  }

  try {
    for await (const key of redis.scanIterator({ MATCH: 'events:*', COUNT: 100 })) {
      await redis.del(key);
    }
  } catch (error) {
    console.error('Event cache invalidation failed:', error.message);
  }
}

function normalizeEvent(input, { partial = false } = {}) {
  const event = {};
  for (const field of EDITABLE_FIELDS) {
    if (Object.hasOwn(input, field)) {
      event[field] = input[field];
    }
  }

  if (!partial || Object.hasOwn(event, 'title')) {
    if (
      typeof event.title !== 'string' ||
      event.title.trim().length < 3 ||
      event.title.trim().length > 120
    ) {
      throw new ApiError(400, 'Title must be between 3 and 120 characters');
    }
    event.title = event.title.trim();
  }

  if (!partial || Object.hasOwn(event, 'description')) {
    if (
      typeof event.description !== 'string' ||
      event.description.trim().length < 10 ||
      event.description.trim().length > 5000
    ) {
      throw new ApiError(400, 'Description must be between 10 and 5000 characters');
    }
    event.description = event.description.trim();
  }

  if (!partial || Object.hasOwn(event, 'category')) {
    if (!EVENT_CATEGORIES.includes(event.category)) {
      throw new ApiError(400, 'Choose a valid event category');
    }
  }

  if (!partial || Object.hasOwn(event, 'location')) {
    const location = event.location;
    if (!location || typeof location !== 'object' || Array.isArray(location)) {
      throw new ApiError(400, 'Event location is required');
    }

    const venue = typeof location.venue === 'string' ? location.venue.trim() : '';
    const city = typeof location.city === 'string' ? location.city.trim() : '';
    if (!venue || venue.length > 160 || !city || city.length > 120) {
      throw new ApiError(400, 'Location must include a venue and city');
    }

    event.location = {
      venue,
      city,
      address: typeof location.address === 'string' ? location.address.trim() : '',
    };
  }

  if (!partial || Object.hasOwn(event, 'startsAt')) {
    const startsAt = new Date(event.startsAt);
    if (Number.isNaN(startsAt.getTime())) {
      throw new ApiError(400, 'Event start date is invalid');
    }
    event.startsAt = startsAt;
  }

  if (Object.hasOwn(event, 'endsAt') && event.endsAt !== null) {
    const endsAt = new Date(event.endsAt);
    if (Number.isNaN(endsAt.getTime())) {
      throw new ApiError(400, 'Event end date is invalid');
    }
    if (event.startsAt && endsAt <= event.startsAt) {
      throw new ApiError(400, 'Event end date must be after its start date');
    }
    event.endsAt = endsAt;
  }

  if (!partial || Object.hasOwn(event, 'totalSlots')) {
    if (
      !Number.isSafeInteger(event.totalSlots) ||
      event.totalSlots < 1 ||
      event.totalSlots > 1000000
    ) {
      throw new ApiError(400, 'Total slots must be a whole number between 1 and 1000000');
    }
  }

  if (!partial || Object.hasOwn(event, 'priceAmount')) {
    if (
      !Number.isSafeInteger(event.priceAmount) ||
      event.priceAmount < 0 ||
      event.priceAmount > 100000000
    ) {
      throw new ApiError(400, 'Price amount must be a whole number in the supported range');
    }
  }

  if (Object.hasOwn(event, 'currency')) {
    if (typeof event.currency !== 'string' || !/^[A-Za-z]{3}$/.test(event.currency)) {
      throw new ApiError(400, 'Currency must be a three-letter ISO code');
    }
    event.currency = event.currency.toUpperCase();
  } else if (!partial) {
    event.currency = 'INR';
  }

  if (Object.hasOwn(event, 'status') && !EVENT_STATUSES.includes(event.status)) {
    throw new ApiError(400, 'Choose a valid event status');
  } else if (!partial) {
    event.status = 'draft';
  }

  if (Object.hasOwn(event, 'imageUrls')) {
    if (!Array.isArray(event.imageUrls) || event.imageUrls.length > 10) {
      throw new ApiError(400, 'An event can have at most 10 images');
    }

    event.imageUrls = event.imageUrls.map((value) => {
      try {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol)) {
          throw new Error('Invalid protocol');
        }
        return url.toString();
      } catch {
        throw new ApiError(400, 'Event images must use valid HTTP or HTTPS URLs');
      }
    });
  } else if (!partial) {
    event.imageUrls = [];
  }

  return event;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPublicFilter(query) {
  const filter = { status: 'published', startsAt: { $gte: new Date() } };
  if (typeof query.category === 'string' && EVENT_CATEGORIES.includes(query.category)) {
    filter.category = query.category;
  }

  if (typeof query.city === 'string' && query.city.trim()) {
    filter['location.city'] = {
      $regex: escapeRegex(query.city.trim().slice(0, 80)),
      $options: 'i',
    };
  }

  if (typeof query.q === 'string' && query.q.trim()) {
    filter.$text = { $search: query.q.trim().slice(0, 80) };
  }

  if (query.from || query.to) {
    const startsAt = { ...filter.startsAt };
    if (query.from) {
      const from = new Date(query.from);
      if (Number.isNaN(from.getTime())) {
        throw new ApiError(400, 'Start date filter is invalid');
      }
      startsAt.$gte = from > startsAt.$gte ? from : startsAt.$gte;
    }
    if (query.to) {
      const to = new Date(query.to);
      if (Number.isNaN(to.getTime())) {
        throw new ApiError(400, 'End date filter is invalid');
      }
      startsAt.$lte = to;
    }
    if (startsAt.$lte && startsAt.$gte > startsAt.$lte) {
      throw new ApiError(400, 'Start date filter must be before the end date filter');
    }
    filter.startsAt = startsAt;
  }

  return filter;
}

function pagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 12));
  return { page, limit, skip: (page - 1) * limit };
}

async function listPublicEvents(query) {
  const page = pagination(query);
  const filter = buildPublicFilter(query);
  const key = cacheKey('list', {
    q: typeof query.q === 'string' ? query.q.trim().slice(0, 80) : '',
    category: query.category || '',
    city: typeof query.city === 'string' ? query.city.trim().slice(0, 80).toLowerCase() : '',
    from: query.from || '',
    to: query.to || '',
    page: page.page,
    limit: page.limit,
  });
  const cached = await readCache(key);
  if (cached) {
    return cached;
  }

  const [items, totalItems] = await Promise.all([
    Event.find(filter).sort({ startsAt: 1 }).skip(page.skip).limit(page.limit).lean(),
    Event.countDocuments(filter),
  ]);
  const result = {
    items,
    pagination: {
      page: page.page,
      limit: page.limit,
      totalItems,
      totalPages: Math.ceil(totalItems / page.limit),
    },
  };
  await writeCache(key, result);
  return result;
}

async function listAdminEvents(query) {
  const page = pagination(query);
  const filter = {};
  if (typeof query.status === 'string' && EVENT_STATUSES.includes(query.status)) {
    filter.status = query.status;
  }
  const [items, totalItems] = await Promise.all([
    Event.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit).lean(),
    Event.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: page.page,
      limit: page.limit,
      totalItems,
      totalPages: Math.ceil(totalItems / page.limit),
    },
  };
}

async function getPublicEvent(eventId) {
  const key = cacheKey('detail', eventId);
  const cached = await readCache(key);
  if (cached) {
    return cached;
  }

  const event = await Event.findOne({ _id: eventId, status: 'published' }).lean();
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  await writeCache(key, event);
  return event;
}

async function getAdminEvent(eventId) {
  const event = await Event.findById(eventId).lean();
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }
  return event;
}

async function createEvent(input, userId) {
  const fields = normalizeEvent(input);
  const event = await Event.create({
    ...fields,
    totalSlots: fields.totalSlots,
    availableSlots: fields.totalSlots,
    createdBy: userId,
  });
  await invalidateCache();
  return event;
}

async function updateEvent(eventId, input) {
  const fields = normalizeEvent(input, { partial: true });
  if (!Object.keys(fields).length) {
    throw new ApiError(400, 'Provide at least one event field to update');
  }

  const current = await Event.findById(eventId);
  if (!current) {
    throw new ApiError(404, 'Event not found');
  }

  if (Object.hasOwn(fields, 'totalSlots')) {
    const reservedSlots = current.totalSlots - current.availableSlots;
    if (fields.totalSlots < reservedSlots) {
      throw new ApiError(409, 'Total slots cannot be lower than already reserved slots');
    }
    fields.availableSlots = fields.totalSlots - reservedSlots;
  }

  const startsAt = fields.startsAt || current.startsAt;
  const endsAt = Object.hasOwn(fields, 'endsAt') ? fields.endsAt : current.endsAt;
  if (endsAt && startsAt && endsAt <= startsAt) {
    throw new ApiError(400, 'Event end date must be after its start date');
  }

  const updated = await Event.findOneAndUpdate(
    { _id: eventId, __v: current.__v },
    { $set: fields, $inc: { __v: 1 } },
    { new: true, runValidators: true }
  );
  if (!updated) {
    throw new ApiError(409, 'This event changed while you were editing it. Reload and try again.');
  }

  await invalidateCache();
  return updated;
}

async function cancelEvent(eventId) {
  const event = await Event.findOneAndUpdate(
    { _id: eventId, status: { $ne: 'cancelled' } },
    { $set: { status: 'cancelled' }, $inc: { __v: 1 } },
    { new: true }
  );
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  await invalidateCache();
  return event;
}

module.exports = {
  buildPublicFilter,
  cancelEvent,
  createEvent,
  getAdminEvent,
  getPublicEvent,
  invalidateEventCache: invalidateCache,
  listAdminEvents,
  listPublicEvents,
  normalizeEvent,
  updateEvent,
};
