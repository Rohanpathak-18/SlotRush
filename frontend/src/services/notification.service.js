import api from './api';

const notificationService = {
  async list(params = {}) {
    const response = await api.get('/notifications', { params });
    return response.data.data;
  },
  async markRead(id) {
    const response = await api.post(`/notifications/${id}/read`);
    return response.data.data.notification;
  },
  async markAllRead() {
    const response = await api.post('/notifications/read-all');
    return response.data.data.updatedCount;
  },
};

export default notificationService;
