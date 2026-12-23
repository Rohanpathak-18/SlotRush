const { createHmac, timingSafeEqual } = require('node:crypto');
const mongoose = require('mongoose');
const Booking = require('../../bookings/models/Booking');
const bookingService = require('../../bookings/services/booking.service');
const Payment = require('../models/Payment');
const { getRazorpayClient } = require('./razorpay.service');
const ApiError = require('../../../utils/ApiError');

function validKey(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9._:-]{8,128}$/.test(value)) {
    throw new ApiError(400, 'A valid Idempotency-Key header is required');
  }
}

function signatureMatches(expected, actual) {
  if (typeof actual !== 'string' || !/^[a-f0-9]{64}$/i.test(actual)) return false;
  const expectedBuffer = Buffer.from(expected, 'hex');
  const actualBuffer = Buffer.from(actual, 'hex');
  return (
    expectedBuffer.length === actualBuffer.length && timingSafeEqual(expectedBuffer, actualBuffer)
  );
}

function verifyCheckoutSignature(orderId, paymentId, signature) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) throw new ApiError(503, 'Payments are not configured');
  const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  if (!signatureMatches(expected, signature))
    throw new ApiError(400, 'Payment signature is invalid');
}

async function createOrder({ bookingId, userId, idempotencyKey }) {
  validKey(idempotencyKey);
  const gateway = getRazorpayClient();
  const existing = await Payment.findOne({ user: userId, idempotencyKey }).select(
    '+idempotencyKey'
  );
  if (existing) {
    if (existing.booking.toString() !== bookingId)
      throw new ApiError(409, 'This Idempotency-Key was already used');
    if (existing.status !== 'created' || !existing.orderId)
      throw new ApiError(409, 'This payment attempt cannot be reused');
    return publicOrder(existing);
  }

  const booking = await Booking.findOne({ _id: bookingId, user: userId });
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (booking.status !== 'reserved' || booking.expiresAt <= new Date()) {
    throw new ApiError(409, 'Reservation expired or is no longer active');
  }
  const amount = Math.round(booking.totalAmount * 100);
  if (!Number.isSafeInteger(amount) || amount < 1)
    throw new ApiError(400, 'Booking amount cannot be paid online');

  const session = await mongoose.startSession();
  let payment;
  try {
    await session.withTransaction(async () => {
      const prior = await Payment.findOne({ user: userId, idempotencyKey }).session(session);
      if (prior) {
        payment = prior;
        return;
      }
      const current = await Booking.findOneAndUpdate(
        { _id: bookingId, user: userId, status: 'reserved', expiresAt: { $gt: new Date() } },
        { $inc: { paymentAttempts: 1 } },
        { new: true, session }
      );
      if (!current) throw new ApiError(409, 'Reservation expired or is no longer active');
      const receipt = `${current.bookingReference.replace(/[^A-Za-z0-9]/g, '').slice(0, 24)}${current.paymentAttempts}`;
      [payment] = await Payment.create(
        [
          {
            booking: current._id,
            user: userId,
            attempt: current.paymentAttempts,
            idempotencyKey,
            receipt,
            amount,
            currency: current.currency,
            status: 'initiating',
          },
        ],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  if (payment.status === 'created' && payment.orderId) return publicOrder(payment);
  try {
    const order = await gateway.orders.create({
      amount: payment.amount,
      currency: payment.currency,
      receipt: payment.receipt,
      notes: { bookingId: payment.booking.toString(), paymentAttempt: String(payment.attempt) },
    });
    payment.orderId = order.id;
    payment.status = 'created';
    await payment.save();
    return publicOrder(payment);
  } catch (error) {
    payment.status = 'failed';
    payment.failureReason = 'Gateway order creation failed';
    await payment.save();
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, 'Could not start the payment. Please retry with a new Idempotency-Key');
  }
}

function publicOrder(payment) {
  return {
    paymentId: payment.id,
    orderId: payment.orderId,
    amount: payment.amount,
    currency: payment.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    bookingId: payment.booking.toString(),
  };
}

async function captureAndConfirm(payment, razorpayPaymentId) {
  const gateway = getRazorpayClient();
  let remote = await gateway.payments.fetch(razorpayPaymentId);
  if (
    remote.order_id !== payment.orderId ||
    remote.amount !== payment.amount ||
    remote.currency !== payment.currency
  ) {
    throw new ApiError(400, 'Payment details do not match this booking');
  }
  if (remote.status === 'authorized') {
    remote = await gateway.payments.capture(razorpayPaymentId, payment.amount, payment.currency);
  }
  if (remote.status !== 'captured') throw new ApiError(409, 'Payment has not been captured');

  const session = await mongoose.startSession();
  let booking;
  let confirmationError;
  let wasConfirmed = false;
  try {
    await session.withTransaction(async () => {
      const fresh = await Payment.findById(payment._id).session(session);
      if (fresh.status === 'captured') {
        booking = await Booking.findById(fresh.booking).session(session);
        return;
      }
      if (fresh.status === 'failed') throw new ApiError(409, 'This payment attempt has failed');
      booking = await bookingService.confirmPaidReservation({
        bookingId: fresh.booking,
        userId: fresh.user,
        paymentId: fresh._id,
        session,
      });
      wasConfirmed = true;
      fresh.razorpayPaymentId = razorpayPaymentId;
      fresh.status = 'captured';
      fresh.capturedAt = new Date();
      await fresh.save({ session });
    });
  } catch (error) {
    if (error.statusCode !== 409) throw error;
    confirmationError = error;
  } finally {
    await session.endSession();
  }
  if (confirmationError) {
    try {
      const refund = await gateway.payments.refund(razorpayPaymentId, {
        amount: payment.amount,
        receipt: `refund${payment.receipt}`.slice(0, 40),
        notes: { reason: 'Reservation was no longer active' },
      });
      await Payment.updateOne(
        { _id: payment._id, status: { $ne: 'captured' } },
        { $set: { status: 'refund_pending', razorpayPaymentId, refundId: refund.id } }
      );
      return null;
    } catch {
      await Payment.updateOne(
        { _id: payment._id, status: { $ne: 'captured' } },
        {
          $set: {
            status: 'refund_pending',
            razorpayPaymentId,
            failureReason:
              'Payment captured after reservation ended; refund requires reconciliation',
          },
        }
      );
      return null;
    }
  }
  if (wasConfirmed && booking) {
    const [{ createNotification }, { completeWaitlistBooking }] = await Promise.all([
      Promise.resolve(require('../../notifications/services/notification.service')),
      Promise.resolve(require('../../waitlist/services/waitlist.service')),
    ]);
    await Promise.all([
      createNotification({
        userId: payment.user,
        type: 'booking.confirmed',
        title: 'Booking confirmed',
        message: 'Your payment was captured and your event booking is confirmed.',
        data: { bookingId: booking.id, paymentId: payment.id },
      }),
      completeWaitlistBooking(booking._id),
    ]);
  }
  return booking;
}

async function verifyPayment({ userId, orderId, razorpayPaymentId, signature }) {
  if (
    ![orderId, razorpayPaymentId].every((value) => typeof value === 'string' && value.length <= 100)
  ) {
    throw new ApiError(400, 'Payment details are invalid');
  }
  verifyCheckoutSignature(orderId, razorpayPaymentId, signature);
  const payment = await Payment.findOne({ user: userId, orderId });
  if (!payment) throw new ApiError(404, 'Payment attempt not found');
  const booking = await captureAndConfirm(payment, razorpayPaymentId);
  return {
    booking,
    payment: { id: payment.id, status: booking ? 'captured' : 'refund_pending', razorpayPaymentId },
  };
}

async function listAdminPayments(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 25));
  const filter = {};
  const allowedStatuses = [
    'initiating',
    'created',
    'authorized',
    'captured',
    'failed',
    'refund_pending',
    'refunded',
  ];
  if (allowedStatuses.includes(query.status)) filter.status = query.status;
  const [items, totalItems] = await Promise.all([
    Payment.find(filter)
      .populate('user', 'name email')
      .populate('booking', 'bookingReference eventSnapshot status')
      .select('-idempotencyKey -webhookEventIds')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);
  return {
    items,
    pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  };
}

async function releaseFailedPayment(payment, razorpayPaymentId, reason) {
  if (payment.razorpayPaymentId && payment.razorpayPaymentId !== razorpayPaymentId) return;
  await Payment.updateOne(
    { _id: payment._id, status: { $nin: ['captured', 'refunded'] } },
    {
      $set: {
        status: 'failed',
        razorpayPaymentId: razorpayPaymentId || payment.razorpayPaymentId,
        failureReason: String(reason || 'Payment failed').slice(0, 300),
      },
    }
  );
}

function verifyWebhookSignature(rawBody, signature) {
  if (!Buffer.isBuffer(rawBody) || !process.env.RAZORPAY_WEBHOOK_SECRET) {
    throw new ApiError(503, 'Payment webhooks are not configured');
  }
  const expected = createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  if (!signatureMatches(expected, signature))
    throw new ApiError(400, 'Webhook signature is invalid');
}

async function handleWebhook({ rawBody, signature, eventId, payload }) {
  verifyWebhookSignature(rawBody, signature);
  if (eventId) {
    const seen = await Payment.exists({ webhookEventIds: eventId });
    if (seen) return { duplicate: true };
  }
  if (payload.event === 'refund.processed' || payload.event === 'refund.failed') {
    const refund = payload?.payload?.refund?.entity;
    if (!refund?.payment_id) return { ignored: true };
    const update = {
      status: payload.event === 'refund.processed' ? 'refunded' : 'refund_pending',
      refundId: refund.id,
    };
    if (payload.event === 'refund.processed') update.refundedAt = new Date();
    else update.failureReason = 'Refund processing failed and requires reconciliation';
    await Payment.updateOne(
      { razorpayPaymentId: refund.payment_id, status: 'refund_pending' },
      { $set: update, ...(eventId ? { $addToSet: { webhookEventIds: eventId } } : {}) }
    );
    return { received: true };
  }
  const entity = payload?.payload?.payment?.entity;
  if (!entity?.order_id || !entity?.id) return { ignored: true };
  const payment = await Payment.findOne({ orderId: entity.order_id });
  if (!payment) return { ignored: true };
  if (entity.amount !== payment.amount || entity.currency !== payment.currency) {
    throw new ApiError(400, 'Webhook payment details do not match');
  }
  if (payload.event === 'payment.captured') {
    await captureAndConfirm(payment, entity.id);
    if (eventId)
      await Payment.updateOne({ _id: payment._id }, { $addToSet: { webhookEventIds: eventId } });
  } else if (payload.event === 'payment.failed') {
    await releaseFailedPayment(payment, entity.id, entity.error_description || entity.error_reason);
    if (eventId)
      await Payment.updateOne({ _id: payment._id }, { $addToSet: { webhookEventIds: eventId } });
  } else {
    return { ignored: true };
  }
  return { received: true };
}

module.exports = {
  createOrder,
  handleWebhook,
  listAdminPayments,
  verifyCheckoutSignature,
  verifyPayment,
  verifyWebhookSignature,
};
