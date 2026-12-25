import axios from 'axios';

const TOKEN_KEY = 'it_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// One axios instance for the whole app. "/api" is forwarded to Express by Vite in development.
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 15000 });

// Attach the login token to every request.
api.interceptors.request.use((request) => {
  const token = tokenStore.get();
  if (token) request.headers.Authorization = `Bearer ${token}`;
  return request;
});

// If the server says the token is no longer valid, forget it and go back to the login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const onAuthPage = ['/login', '/register'].includes(window.location.pathname);
    if (error.response?.status === 401 && tokenStore.get() && !onAuthPage) {
      tokenStore.clear();
      window.location.assign('/login');
    }
    return Promise.reject(error);
  },
);

// A readable message for any failed request.
export function errorMessage(error) {
  if (error.response?.data?.error) return error.response.data.error;
  if (error.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (!error.response) return 'Cannot reach the server. Is it running?';
  return 'Something went wrong.';
}

// Field errors from the server, as { fieldName: message }, for showing under each input.
export function fieldErrors(error) {
  const details = error.response?.data?.details || [];
  return Object.fromEntries(details.map((d) => [d.field, d.message]));
}
