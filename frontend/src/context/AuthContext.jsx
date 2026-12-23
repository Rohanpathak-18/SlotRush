import { createContext, useContext, useEffect } from 'react';
import authService from '../services/auth.service';
import useAuthStore from '../store/authStore';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);

  useEffect(() => {
    let active = true;

    authService
      .getCurrentUser()
      .then((currentUser) => {
        if (active) {
          useAuthStore.getState().setAuthenticated(currentUser);
        }
      })
      .catch(() => {
        if (active) {
          useAuthStore.getState().setAnonymous();
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return <AuthContext.Provider value={{ user, status }}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used inside AuthProvider');
  }

  return context;
}
