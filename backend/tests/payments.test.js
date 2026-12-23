const { createHmac } = require('node:crypto');
const paymentService = require('../src/modules/payments/services/payment.service');

describe('payment signature validation', () => {
  afterEach(() => {
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });

  test('accepts a valid checkout signature and rejects a modified signature', () => {
    process.env.RAZORPAY_KEY_SECRET = 'test-secret';
    const signature = createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update('order_123|pay_123')
      .digest('hex');

    expect(() =>
      paymentService.verifyCheckoutSignature('order_123', 'pay_123', signature)
    ).not.toThrow();
    expect(() =>
      paymentService.verifyCheckoutSignature('order_123', 'pay_123', '0'.repeat(64))
    ).toThrow('Payment signature is invalid');
  });

  test('verifies a webhook against its exact raw body', () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'webhook-secret';
    const body = Buffer.from('{"event":"payment.captured"}');
    const signature = createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(body)
      .digest('hex');

    expect(() => paymentService.verifyWebhookSignature(body, signature)).not.toThrow();
    expect(() =>
      paymentService.verifyWebhookSignature(Buffer.from('{"event":"payment.failed"}'), signature)
    ).toThrow('Webhook signature is invalid');
  });
});
