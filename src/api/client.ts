import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const RAW_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:8090';

const normalizedBase = RAW_BASE_URL.replace(/\/+$/, '');
const API_BASE_URL = normalizedBase.endsWith('/api/v1/admin')
  ? normalizedBase
  : `${normalizedBase}/api/v1/admin`;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    const [savedToken, savedUserId, savedDistrict] = await Promise.all([
      AsyncStorage.getItem('uyir_admin_token'),
      AsyncStorage.getItem('uyir_admin_user_id'),
      AsyncStorage.getItem('uyir_active_district'),
    ]);

    config.headers = config.headers || {};

    if (!config.headers['x-user-id']) {
      config.headers['x-user-id'] = (savedUserId || 'ADMIN005').trim();
    }

    if (!config.headers['x-user-role']) {
      config.headers['x-user-role'] = 'ADMIN';
    }

    if (savedToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${savedToken.trim()}`;
    }

    if (
      savedDistrict &&
      savedDistrict !== 'ALL' &&
      config.method?.toLowerCase() === 'get'
    ) {
      config.params = {
        ...config.params,
        districtId: savedDistrict,
      };
    }

    return config;
  },
  (error) => Promise.reject(error),
);

export default apiClient;