import axios from "axios";
import API_URL from "./config";

export const TOKEN_KEY = "authToken";
export const SESSION_EXPIRED_EVENT = "auth:expired";

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(undefined, (error) => {
  // A 401 on a request that carried a token means the session is no longer
  // valid. A failed login also returns 401 but sends no token.
  if (
    error.response?.status === 401 &&
    error.config?.headers?.Authorization ===
      `Bearer ${window.localStorage.getItem(TOKEN_KEY)}`
  ) {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  return Promise.reject(error);
});

export default api;
