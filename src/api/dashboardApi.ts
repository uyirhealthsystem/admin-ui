import apiClient from './client';

export type DateFilterParams = {
  fromDate?: string;
  toDate?: string;
  from?: string;
  to?: string;
  interval?: 'day' | 'week' | 'month' | string;
  granularity?: string;
  districtId?: string;
  district?: string;
};

export const dashboardApi = {
  getOverallMetrics: (params?: DateFilterParams) =>
    apiClient.get('/dashboard/metrics', { params }),

  getServiceStatistics: (params?: DateFilterParams) =>
    apiClient.get('/dashboard/service-statistics', { params }),

  getDistrictStatistics: (params?: DateFilterParams) =>
    apiClient.get('/dashboard/district-statistics', { params }),

  getAnalyticsScope: () =>
    apiClient.get('/analytics/scope'),
};

export default dashboardApi;