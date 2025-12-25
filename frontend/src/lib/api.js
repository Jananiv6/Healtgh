import axios from 'axios';

const API_URL = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Dashboard
export const getDashboardStats = () => api.get('/dashboard/stats');

// Vitals
export const getVitals = (params) => api.get('/vitals', { params });
export const createVital = (data) => api.post('/vitals', data);
export const deleteVital = (id) => api.delete(`/vitals/${id}`);
export const getVitalTypes = () => api.get('/vitals/types');

// Reports
export const getReports = (params) => api.get('/reports', { params });
export const getReport = (id) => api.get(`/reports/${id}`);
export const uploadReport = (formData) => api.post('/reports', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
export const deleteReport = (id) => api.delete(`/reports/${id}`);
export const getReportTypes = () => api.get('/reports/types');

// Get file URL with auth
export const getFileUrl = (filename) => `${API_URL}/files/${filename}`;

// Shares
export const createShare = (data) => api.post('/shares', data);
export const getMyShares = () => api.get('/shares/my-shares');
export const getSharedWithMe = () => api.get('/shares/shared-with-me');
export const revokeShare = (id) => api.delete(`/shares/${id}`);
export const getReportShares = (reportId) => api.get(`/shares/report/${reportId}`);

export default api;
