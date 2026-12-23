const mongoose = require('mongoose');
const { BOOKING_STATUSES } = require('../../../constants');

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: { type: String, required: true, unique: true, immutable: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    eventSnapshot: {
      title: { type: String, required: true },
      startsAt: { type: Date, required: true },
      venue: { type: String, required: true },
      city: { type: String, required: true },
      priceAmount: { type: Number, required: true, min: 0 },
      currency: { type: String, required: true, minlength: 3, maxlength: 3 },
    },
    quantity: { type: Number, required: true, min: 1, max: 8 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, minlength: 3, maxlength: 3 },
    status: {
      type: String,
      required: true,
      enum: BOOKING_STATUSES,
      default: 'reserved',
      index: true,
    },
    idempotencyKey: { type: String, maxlength: 128, select: false },
    expiresAt: { type: Date, required: true, index: true },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    paymentAttempts: { type: Number, default: 0, min: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, result) {
        delete result.idempotencyKey;
        delete result.__v;
        return result;
      },
    },
  }
);

bookingSchema.index(
  { user: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
