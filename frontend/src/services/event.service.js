import api from './api';

const eventService = {
  async getEvent(eventId, { signal } = {}) {
    const response = await api.get(`/events/${eventId}`, { signal });
    return response.data.data.event;
  },

  async getEvents(params, { signal } = {}) {
    const response = await api.get('/events', { params, signal });
    return response.data.data;
  },
};

export default eventService;
