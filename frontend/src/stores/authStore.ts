import { create } from 'zustand';
import { authAPI } from '@/api/client';

export type UserRole = 'admin' | 'employee' | 'viewer';

interface AuthState {
  token: string | null;
  user: Record<string, unknown> | null;
  role: UserRole;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  loadProfile: () => Promise<void>;
  isAdmin: () => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem('token'),
  user: null,
  role: 'employee',
  loading: false,
  login: async (username, password) => {
    set({ loading: true });
    try {
      const res = await authAPI.login(username, password);
      localStorage.setItem('token', res.token);
      const role = (res.user as Record<string, unknown>)?.role as UserRole || 'employee';
      set({ 
        token: res.token, 
        user: res.user as Record<string, unknown>,
        role,
        loading: false 
      });
    } catch (e) {
      set({ loading: false });
      throw e;
    }
  },
  logout: () => {
    localStorage.removeItem('token');
    set({ token: null, user: null, role: 'employee' });
    window.location.href = '/login';
  },
  loadProfile: async () => {
    try {
      const res = await authAPI.getProfile();
      const user = (res as { user: Record<string, unknown> }).user;
      const role = (user?.role as UserRole) || 'employee';
      set({ user, role });
    } catch {
      // ignore
    }
  },
  isAdmin: () => get().role === 'admin',
}));
