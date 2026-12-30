import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('assetwise_token'));
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('assetwise_user'));
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(token));

  const saveSession = useCallback(({ token: nextToken, user: nextUser }) => {
    localStorage.setItem('assetwise_token', nextToken);
    localStorage.setItem('assetwise_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('assetwise_token');
    localStorage.removeItem('assetwise_user');
    setToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((nextUser) => {
    localStorage.setItem('assetwise_user', JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    apiRequest('/api/auth/me')
      .then(({ user: currentUser }) => {
        if (!active) return;
        localStorage.setItem('assetwise_user', JSON.stringify(currentUser));
        setUser(currentUser);
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token, logout]);

  const login = useCallback(async (credentials) => {
    const session = await apiRequest('/api/auth/login', {
      method: 'POST', body: JSON.stringify(credentials),
    });
    saveSession(session);
    return session.user;
  }, [saveSession]);

  const register = useCallback(async (details) => {
    const session = await apiRequest('/api/auth/register', {
      method: 'POST', body: JSON.stringify(details),
    });
    saveSession(session);
    return session.user;
  }, [saveSession]);

  const value = useMemo(() => ({
    user, token, loading, login, register, logout, updateUser,
    isStaff: user?.role === 'staff',
    isResident: user?.role === 'resident',
    hasRole: (role) => user?.role === role,
  }), [user, token, loading, login, register, logout, updateUser]);

  return createElement(AuthContext.Provider, { value }, children);
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
