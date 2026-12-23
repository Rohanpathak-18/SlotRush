const EVENT_CATEGORIES = [
  'music',
  'sports',
  'arts-culture',
  'food-drink',
  'business',
  'community',
  'other',
];

const EVENT_STATUSES = ['draft', 'published', 'cancelled'];
const BOOKING_STATUSES = ['reserved', 'confirmed', 'cancelled', 'expired', 'failed'];

module.exports = { BOOKING_STATUSES, EVENT_CATEGORIES, EVENT_STATUSES };
