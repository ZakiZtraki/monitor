import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true, // send httpOnly cookies
  headers: { 'Content-Type': 'application/json' },
});

let _onUnauthorized = null;

export function setUnauthorizedHandler(fn) {
  _onUnauthorized = fn;
}

// Auto-refresh on 401
api.interceptors.response.use(
  res => res,
  async err => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        await api.post('/auth/refresh');
        return api(original);
      } catch {
        if (_onUnauthorized) _onUnauthorized();
      }
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  login:   (username, password) => api.post('/auth/login', { username, password }),
  logout:  ()                   => api.post('/auth/logout'),
  me:      ()                   => api.get('/auth/me'),
  refresh: ()                   => api.post('/auth/refresh'),
};

export const sessionsApi = {
  list:   ()                    => api.get('/sessions'),
  create: (cols, rows)          => api.post('/sessions', { cols, rows }),
  remove: (id)                  => api.delete(`/sessions/${id}`),
};

export default api;
