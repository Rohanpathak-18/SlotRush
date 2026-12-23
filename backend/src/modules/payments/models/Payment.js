const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    attempt: { type: Number, required: true, min: 1 },
    idempotencyKey: { type: String, required: true, select: false },
    receipt: { type: String, required: true, unique: true },
    orderId: { type: String, default: null, unique: true, sparse: true },
    razorpayPaymentId: { type: String, default: null, unique: true, sparse: true },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, required: true, minlength: 3, maxlength: 3 },
    status: {
      type: String,
      enum: [
        'initiating',
        'created',
        'authorized',
        'captured',
        'failed',
        'refund_pending',
        'refunded',
      ],
      default: 'initiating',
      required: true,
      index: true,
    },
    failureReason: { type: String, maxlength: 300, default: null },
    capturedAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
    refundId: { type: String, default: null },
    webhookEventIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

paymentSchema.index({ booking: 1, attempt: 1 }, { unique: true });
paymentSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true });

module.exports = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
