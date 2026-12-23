import api from './api';

const waitlistService = {
  async join(eventId, quantity) {
    const response = await api.post('/waitlist', { eventId, quantity });
    return response.data.data.entry;
  },
  async list() {
    const response = await api.get('/waitlist');
    return response.data.data.entries;
  },
  async leave(entryId) {
    const response = await api.delete(`/waitlist/${entryId}`);
    return response.data.data.entry;
  },
};

export default waitlistService;
