/**
 * API Client with Axios interceptors for JWT authentication and error handling.
 */
import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5001/api';

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json;charset=UTF-8',
    'Accept': 'application/json',
  },
});

apiClient.defaults.transformRequest = [
  (data, headers) => {
    if (headers) {
      headers['Content-Type'] = 'application/json;charset=UTF-8';
      headers['Accept'] = 'application/json';
    }
    return JSON.stringify(data);
  },
];

// Request interceptor: Add JWT token to requests
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor: Handle 401 errors and refresh tokens
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // If 401 and we haven't retried yet, try to refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
          throw new Error('No refresh token');
        }

        const response = await axios.get(`${API_BASE_URL}/auth/refresh`, {
          headers: {
            Authorization: `Bearer ${refreshToken}`,
          },
        });

        const { access_token } = response.data;
        localStorage.setItem('access_token', access_token);

        // Retry original request with new token
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${access_token}`;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Refresh failed, clear tokens and redirect to login
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export const sendDeviceCommand = async (espId: string, command: "WATER_ON" | "WATER_OFF") => {
  return apiClient.post(`/devices/${espId}/command`, { command });
};

export const setDeviceMode = async (espId: string, mode: "AUTO" | "MANUAL") => {
  return apiClient.post(`/devices/${espId}/mode`, { mode });
};

export default apiClient;

// Centralized API helpers for plant and device data

export const fetchPlants = async () => {
  const response = await apiClient.get('/plants');
  return response.data;
};

export const fetchDevices = async () => {
  const response = await apiClient.get('/devices');
  return response.data;
};

export const fetchLatestTelemetry = async (espId: string) => {
  const response = await apiClient.get(`/data/${espId}/latest`);
  return response.data;
};

export const assignDeviceToPlant = async (espId: string, plantId: number) => {
  return apiClient.post('/plants/assign-device', { esp_id: espId, plant_id: plantId });
};

