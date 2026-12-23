import api from './api';

const bookingService = {
  async cancelBooking(bookingId) {
    const response = await api.post(`/bookings/${bookingId}/cancel`);
    return response.data.data.booking;
  },

  async getBooking(bookingId, { signal } = {}) {
    const response = await api.get(`/bookings/${bookingId}`, { signal });
    return response.data.data.booking;
  },

  async getBookings(params = {}, { signal } = {}) {
    const response = await api.get('/bookings', { params, signal });
    return response.data.data;
  },

  async reserve({ eventId, quantity, idempotencyKey }) {
    const response = await api.post(
      '/bookings',
      { eventId, quantity },
      { headers: { 'Idempotency-Key': idempotencyKey } }
    );
    return response.data.data.booking;
  },
};

export default bookingService;
