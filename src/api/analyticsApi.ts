import apiClient from './client';
import { DateFilterParams } from './dashboardApi';

export const analyticsApi = {
  getUsers: (
    endpoint: 'overview' | 'trends' | 'districts' | string,
    params?: DateFilterParams,
  ) => apiClient.get(`/analytics/users/${endpoint}`, { params }),

  getPro: (
    endpoint: 'overview' | 'trends' | 'districts' | string,
    params?: DateFilterParams,
  ) => apiClient.get(`/analytics/pro/${endpoint}`, { params }),

  getHbc: (
    endpoint: 'overview' | 'trends' | 'districts' | string,
    params?: DateFilterParams,
  ) => apiClient.get(`/analytics/hbc/${endpoint}`, { params }),

  getWorkforce: (
    endpoint: 'overview' | 'trends' | 'districts' | string,
    params?: DateFilterParams,
  ) => apiClient.get(`/analytics/workforce/${endpoint}`, { params }),

  getHealthPartner: (
    endpoint:
      | 'overview'
      | 'districts'
      | 'trends'
      | 'top-health-partners'
      | string,
    params?: DateFilterParams,
  ) => apiClient.get(`/analytics/hp/${endpoint}`, { params }),

  getHealthPartnerBlocks: (districtId: string, params?: DateFilterParams) =>
    apiClient.get(
      `/analytics/hp/districts/${encodeURIComponent(districtId)}/blocks`,
      { params },
    ),

  getAmbulance: (
    endpoint:
      | 'summary'
      | 'trends'
      | 'breakdown'
      | 'drivers'
      | 'districts'
      | 'live'
      | 'ambulances'
      | string,
    params?: DateFilterParams,
  ) => apiClient.get(`/analytics/ambulance/${endpoint}`, { params }),

  postHospital: (
    endpoint:
      | 'summary'
      | 'hospitals'
      | 'hospitals/detail'
      | 'trends'
      | 'snapshots'
      | 'snapshots/list'
      | 'snapshots/detail'
      | 'snapshots/delete'
      | string,
    body: Record<string, unknown> = {},
  ) => apiClient.post(`/analytics/hospital/${endpoint}`, body),

  getSuperAdmin: (
    service: 'auth' | 'payments' | 'notifications' | string,
    endpoint: 'overview' | 'trends' | string,
    params?: DateFilterParams,
  ) => apiClient.get(`/analytics/super/${service}/${endpoint}`, { params }),
};

export default analyticsApi;