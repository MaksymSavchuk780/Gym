import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setupInterceptors } from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('pg_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [accessToken, setAccessToken] = useState(() => localStorage.getItem('pg_access'));
  const [refreshToken, setRefreshToken] = useState(() => localStorage.getItem('pg_refresh'));

  const setTokens = useCallback((access, refresh) => {
    setAccessToken(access);
    setRefreshToken(refresh);
    localStorage.setItem('pg_access', access);
    localStorage.setItem('pg_refresh', refresh);
  }, []);

  const login = useCallback((userData, access, refresh) => {
    setUser(userData);
    setTokens(access, refresh);
    localStorage.setItem('pg_user', JSON.stringify(userData));
  }, [setTokens]);

  const updateUser = useCallback((partial) => {
    setUser((prev) => {
      const next = { ...prev, ...partial };
      localStorage.setItem('pg_user', JSON.stringify(next));
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    const token = localStorage.getItem('pg_access');
    if (token) {
      api.post('/auth/logout').catch(() => {});
    }
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
    localStorage.removeItem('pg_user');
    localStorage.removeItem('pg_access');
    localStorage.removeItem('pg_refresh');
    window.location.href = '/login';
  }, []);

  useEffect(() => {
    setupInterceptors(() => accessToken, () => refreshToken, setTokens, logout);
  }, [accessToken, refreshToken, setTokens, logout]);

  return (
    <AuthContext.Provider value={{ user, login, updateUser, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
