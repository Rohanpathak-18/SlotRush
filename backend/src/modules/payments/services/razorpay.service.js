const Razorpay = require('razorpay');
const ApiError = require('../../../utils/ApiError');

let client;

function getRazorpayClient() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new ApiError(503, 'Payments are not configured');
  }
  if (!client) {
    client = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return client;
}

function resetRazorpayClient() {
  client = undefined;
}

module.exports = { getRazorpayClient, resetRazorpayClient };
