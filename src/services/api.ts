import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('slt_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('slt_token')) {
      // Clear stale token if expired
      const url = error.config?.url || '';
      if (!url.includes('/auth/login')) {
        localStorage.removeItem('slt_token');
        localStorage.removeItem('slt_user');
      }
    }
    return Promise.reject(error);
  }
);
