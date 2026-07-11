import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, setupInterceptors } from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('pg_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [accessToken, setAccessToken] = useState(() => localStorage.getItem('pg_access'));
  const [refreshToken, setRefreshToken] = useState(() => localStorage.getItem('pg_refresh'));

  const setTokens = (access, refresh) => {
    setAccessToken(access);
    setRefreshToken(refresh);
    localStorage.setItem('pg_access', access);
    localStorage.setItem('pg_refresh', refresh);
  };

  const login = (userData, access, refresh) => {
    setUser(userData);
    setTokens(access, refresh);
    localStorage.setItem('pg_user', JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
    localStorage.removeItem('pg_user');
    localStorage.removeItem('pg_access');
    localStorage.removeItem('pg_refresh');
    window.location.href = '/login';
  };

  useEffect(() => {
    setupInterceptors(() => accessToken, () => refreshToken, setTokens, logout);
  }, [accessToken, refreshToken]);

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);