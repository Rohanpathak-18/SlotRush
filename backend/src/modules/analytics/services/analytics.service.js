const Booking = require('../../bookings/models/Booking');
const Event = require('../../events/models/Event');
const Payment = require('../../payments/models/Payment');
const User = require('../../users/models/User');

async function getOverview() {
  const [users, events, bookings, bookingStatuses, paymentSummary, recentBookings] =
    await Promise.all([
      User.countDocuments(),
      Event.countDocuments(),
      Booking.countDocuments(),
      Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Payment.aggregate([
        { $match: { status: { $in: ['captured', 'refund_pending', 'refunded'] } } },
        {
          $group: {
            _id: { currency: '$currency', status: '$status' },
            amount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
      Booking.aggregate([
        { $match: { createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

  return {
    totals: { users, events, bookings },
    bookingStatuses: Object.fromEntries(bookingStatuses.map(({ _id, count }) => [_id, count])),
    payments: paymentSummary.map(({ _id, amount, count }) => ({ ..._id, amount, count })),
    bookingsLastSevenDays: recentBookings.map(({ _id, count }) => ({ date: _id, count })),
  };
}

module.exports = { getOverview };
