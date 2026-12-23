const ApiResponse = require('../../../utils/ApiResponse');
const paymentService = require('../services/payment.service');

async function createOrder(request, response) {
  const order = await paymentService.createOrder({
    bookingId: request.body?.bookingId,
    userId: request.user.id,
    idempotencyKey: request.get('Idempotency-Key'),
  });
  response.status(201).json(new ApiResponse(201, { order }, 'Payment order created'));
}

async function verify(request, response) {
  const result = await paymentService.verifyPayment({
    userId: request.user.id,
    orderId: request.body?.razorpay_order_id,
    razorpayPaymentId: request.body?.razorpay_payment_id,
    signature: request.body?.razorpay_signature,
  });
  response.status(200).json(new ApiResponse(200, result, 'Payment verified'));
}

async function webhook(request, response) {
  let payload;
  try {
    payload = JSON.parse(request.body.toString('utf8'));
  } catch {
    response.status(400).json({ message: 'Webhook body is invalid' });
    return;
  }
  const result = await paymentService.handleWebhook({
    rawBody: request.body,
    signature: request.get('x-razorpay-signature'),
    eventId: request.get('x-razorpay-event-id'),
    payload,
  });
  response.status(200).json({ received: true, ...result });
}

async function listAdmin(request, response) {
  const result = await paymentService.listAdminPayments(request.query);
  response.status(200).json(new ApiResponse(200, result, 'Payments retrieved'));
}

module.exports = { createOrder, listAdmin, verify, webhook };
