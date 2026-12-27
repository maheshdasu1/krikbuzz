import axios from 'axios';

export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const api = axios.create({ baseURL: `${API_ORIGIN}/api`, timeout: 20_000 });

export const getUser = () => {
  try { return JSON.parse(localStorage.getItem('krikbuzz-user') || 'null'); } catch { return null; }
};
export const saveSession = ({ token, user }) => {
  localStorage.setItem('krikbuzz-token', token);
  localStorage.setItem('krikbuzz-user', JSON.stringify(user));
};
export const clearSession = () => {
  localStorage.removeItem('krikbuzz-token');
  localStorage.removeItem('krikbuzz-user');
};

api.interceptors.request.use(config => {
  const token = localStorage.getItem('krikbuzz-token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
// An expired session must not leave the header looking signed in.
api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && !error.config.url.startsWith('/auth/') && getUser()) {
    clearSession();
    location.assign('/login');
  }
  return Promise.reject(error);
});

export const errorText = (error, fallback) => error.response?.data?.error || fallback;
export const wsOrigin = () => (import.meta.env.VITE_WS_URL || API_ORIGIN.replace(/^http/, 'ws') || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`).replace(/\/$/, '');
