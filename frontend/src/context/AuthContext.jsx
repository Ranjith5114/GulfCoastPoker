import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, tokenStore } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session from stored JWT on mount
  useEffect(() => {
    const restore = async () => {
      if (!tokenStore.getAccess()) { setLoading(false); return; }
      try {
        const res = await authApi.me();
        setUser(res.data.user);
      } catch {
        tokenStore.clear();
      } finally {
        setLoading(false);
      }
    };
    restore();
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await authApi.login(email, password);
    const { user: u, accessToken, refreshToken } = res.data;
    tokenStore.setTokens(accessToken, refreshToken);
    setUser(u);
    return u;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const res = await authApi.register(name, email, password);
    const { user: u, accessToken, refreshToken } = res.data;
    tokenStore.setTokens(accessToken, refreshToken);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(() => {
    authApi.logout();
    setUser(null);
  }, []);

  const isStaff = user?.role === 'admin' || user?.role === 'reporter';
  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, isStaff, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
