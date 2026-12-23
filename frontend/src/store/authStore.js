import { create } from 'zustand';

const useAuthStore = create((set) => ({
  user: null,
  status: 'loading',
  setAuthenticated(user) {
    set({ user, status: 'authenticated' });
  },
  setAnonymous() {
    set({ user: null, status: 'anonymous' });
  },
  setLoading() {
    set({ status: 'loading' });
  },
}));

export default useAuthStore;
