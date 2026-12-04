import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

let refreshPromise = null;
let onTokensUpdated = null;
let onAuthFailure = null;

export const setupInterceptors = (_getAccess, _getRefresh, setTokensCb, logoutCb) => {
  onTokensUpdated = setTokensCb;
  onAuthFailure = logoutCb;
};

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('pg_access');
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const isProtectedPath = () => {
  const p = window.location.pathname;
  return p.startsWith('/admin') || p.startsWith('/trainer') || p.startsWith('/client');
};

const clearAuthAndRedirect = () => {
  localStorage.removeItem('pg_user');
  localStorage.removeItem('pg_access');
  localStorage.removeItem('pg_refresh');
  const shouldRedirect = isProtectedPath();
  if (onAuthFailure) {
    onAuthFailure(shouldRedirect);
  } else if (shouldRedirect) {
    window.location.href = '/login';
  }
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const reqUrl = originalRequest?.url || '';

    const isAuthEndpoint =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/refresh') ||
      reqUrl.includes('/auth/logout');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      const refreshToken = localStorage.getItem('pg_refresh');
      if (!refreshToken) {
        clearAuthAndRedirect();
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(
              `${API_URL}/auth/refresh`,
              {},
              { headers: { Authorization: `Bearer ${refreshToken}` } }
            )
            .then((res) => {
              const newAccessToken = res.data.access_token;
              localStorage.setItem('pg_access', newAccessToken);
              if (onTokensUpdated) {
                onTokensUpdated(newAccessToken, refreshToken);
              }
              return newAccessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newAccessToken = await refreshPromise;
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        clearAuthAndRedirect();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
