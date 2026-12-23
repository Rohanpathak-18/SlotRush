import api from './api';

const authService = {
  async getCurrentUser() {
    const response = await api.get('/auth/me');
    return response.data.data.user;
  },

  async login(credentials) {
    const response = await api.post('/auth/login', credentials);
    return response.data.data.user;
  },

  async logout() {
    await api.post('/auth/logout');
  },

  async register(details) {
    const response = await api.post('/auth/register', details);
    return response.data.data.user;
  },
};

export default authService;
