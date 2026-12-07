import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@primavera/shared';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  setUser: (user: User) => void;
  setToken: (token: string) => void;
  setIsLoading: (loading: boolean) => void;
  checkAuth: () => Promise<void>;
}

const API_BASE = (import.meta as any).env?.VITE_API_URL || '/api';

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: true,

      setIsLoading: (loading: boolean) => set({ isLoading: loading }),

      login: async (email: string, password: string) => {
        const res = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.message || 'Login failed');
        }

        const data = await res.json();
        set({ user: data.user, token: data.token, isAuthenticated: true });
        
        // Set default auth header for future requests
        get().setToken(data.token);
      },

      register: async (name: string, email: string, password: string) => {
        const res = await fetch(`${API_BASE}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password }),
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.message || 'Registration failed');
        }

        const data = await res.json();
        set({ user: data.user, token: data.token, isAuthenticated: true });
        get().setToken(data.token);
      },

      logout: () => {
        set({ user: null, token: null, isAuthenticated: false });
      },

      setUser: (user: User) => set({ user, isAuthenticated: true }),

      setToken: (token: string) => {
        set({ token });
      },

      checkAuth: async () => {
        const { token } = get();
        if (!token) {
          set({ isLoading: false });
          return;
        }

        try {
          const res = await fetch(`${API_BASE}/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });

          if (res.ok) {
            const data = await res.json();
            set({ user: data.user, isAuthenticated: true, isLoading: false });
          } else {
            set({ user: null, token: null, isAuthenticated: false, isLoading: false });
          }
        } catch {
          set({ user: null, token: null, isAuthenticated: false, isLoading: false });
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ token: state.token }),
      onRehydrateStorage: () => (state) => {
        if (state?.token) {
          state.checkAuth();
        } else {
          state?.setIsLoading?.(false);
        }
      },
    }
  )
);

// Add isLoading setter for hydration
interface AuthStateWithLoading extends AuthState {
  setIsLoading: (loading: boolean) => void;
}

const useAuthStoreWithLoading = useAuthStore as unknown as AuthStateWithLoading;
useAuthStoreWithLoading.setIsLoading = (loading: boolean) => {
  useAuthStore.setState({ isLoading: loading });
};