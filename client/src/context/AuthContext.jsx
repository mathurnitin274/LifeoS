import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { auth as authApi, setToken, getToken } from '../api/client.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    try {
      if (!getToken()) {
        const refreshed = await authApi.refresh().catch(() => null);
        if (!refreshed?.accessToken) {
          setLoading(false);
          return null;
        }
        setToken(refreshed.accessToken);
        setUser(refreshed.user);
        setLoading(false);
        return refreshed.user;
      }
      const { user: me } = await authApi.me();
      setUser(me);
      return me;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { bootstrap(); }, [bootstrap]);

  const login = async (email, password) => {
    const data = await authApi.login(email, password);
    setToken(data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const register = async (name, email, password) => {
    const data = await authApi.register(name, email, password);
    setToken(data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    await authApi.logout().catch(() => {});
    setToken(null);
    setUser(null);
  };

  const updateUser = (patch) => setUser((u) => ({ ...u, ...patch }));

  return (
    <AuthCtx.Provider value={{ user, loading, login, register, logout, updateUser, setUser, refresh: bootstrap }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
