import api from './api';

let checkoutScript;

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('Payment checkout could not load.'));
      document.body.appendChild(script);
    });
  }
  return checkoutScript;
}

const paymentService = {
  async checkout(bookingId, onVerified) {
    await loadCheckout();
    const orderResponse = await api.post(
      '/payments/orders',
      { bookingId },
      { headers: { 'Idempotency-Key': `pay-${crypto.randomUUID()}` } }
    );
    const order = orderResponse.data.data.order;

    return new Promise((resolve, reject) => {
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: 'SlotRush',
        description: 'Event reservation',
        handler: async (result) => {
          try {
            const response = await api.post('/payments/verify', result);
            const booking = response.data.data.booking;
            if (!booking) {
              reject(
                new Error('The reservation ended during payment. A refund has been requested.')
              );
              return;
            }
            onVerified(booking);
            resolve(booking);
          } catch (error) {
            reject(error);
          }
        },
        modal: { ondismiss: () => reject(new Error('Payment was cancelled.')) },
        theme: { color: '#e65b37' },
      });
      checkout.on('payment.failed', (result) => {
        reject(new Error(result.error?.description || 'Payment failed.'));
      });
      checkout.open();
    });
  },
};

export default paymentService;
