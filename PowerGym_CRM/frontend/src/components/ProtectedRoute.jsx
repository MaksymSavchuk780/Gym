import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    const defaultRoutes = {
      admin: '/admin',
      manager: '/admin',
      trainer: '/trainer',
      client: '/client'
    };
    return <Navigate to={defaultRoutes[user?.role] || '/login'} replace />;
  }

  return children;
};