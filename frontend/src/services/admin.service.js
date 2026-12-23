import api from './api';

const adminService = {
  async overview() {
    const response = await api.get('/analytics/overview');
    return response.data.data.overview;
  },
  async users(params = {}) {
    const response = await api.get('/users', { params });
    return response.data.data;
  },
  async updateRole(userId, role) {
    const response = await api.patch(`/users/${userId}/role`, { role });
    return response.data.data.user;
  },
  async bookings(params = {}) {
    const response = await api.get('/bookings/admin', { params });
    return response.data.data;
  },
  async payments(params = {}) {
    const response = await api.get('/payments/admin', { params });
    return response.data.data;
  },
  async events(params = {}) {
    const response = await api.get('/events/admin', { params });
    return response.data.data;
  },
  async createEvent(input) {
    const response = await api.post('/events', input);
    return response.data.data.event;
  },
  async updateEvent(eventId, input) {
    const response = await api.patch(`/events/${eventId}`, input);
    return response.data.data.event;
  },
  async cancelEvent(eventId) {
    const response = await api.delete(`/events/${eventId}`);
    return response.data.data.event;
  },
};

export default adminService;
