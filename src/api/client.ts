import axios, { InternalAxiosRequestConfig } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const RAW_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:8090';

const normalizedBase = RAW_BASE_URL.replace(/\/+$/, '');
const ADMIN_API_BASE_URL = normalizedBase.endsWith('/api/v1/admin')
  ? normalizedBase
  : `${normalizedBase}/api/v1/admin`;

// Optional override if labscan runs on a different host/port than the admin gateway
const RAW_LABSCAN_URL =
  process.env.EXPO_PUBLIC_LABSCAN_API_URL ||'http://13.233.101.200:8082'||
  normalizedBase.replace(/\/api\/v1\/admin$/, '');
const normalizedLabScanBase = RAW_LABSCAN_URL.replace(/\/+$/, '');
const LABSCAN_API_BASE_URL = normalizedLabScanBase.endsWith('/api/v1/labscan')
  ? normalizedLabScanBase
  : `${normalizedLabScanBase}/api/v1/labscan`;

async function attachAdminHeaders(config: InternalAxiosRequestConfig) {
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

  if (savedDistrict && savedDistrict !== 'ALL') {
    if (!config.headers['x-admin-district-id']) {
      config.headers['x-admin-district-id'] = savedDistrict.trim();
    }
    if (config.method?.toLowerCase() === 'get') {
      config.params = {
        ...config.params,
        districtId: savedDistrict,
      };
    }
  }

  return config;
}

export const apiClient = axios.create({
  baseURL: ADMIN_API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export const labScanAdminClient = axios.create({
  baseURL: LABSCAN_API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(attachAdminHeaders, (error) =>
  Promise.reject(error),
);

labScanAdminClient.interceptors.request.use(attachAdminHeaders, (error) =>
  Promise.reject(error),
);

export default apiClient;