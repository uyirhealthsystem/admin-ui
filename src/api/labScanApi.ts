import apiClient from './client';
import { DateFilterParams } from './dashboardApi';

export type CollectorFilterParams = DateFilterParams & {
  type?: string;
  status?: string;
  labId?: string;
};

export const labScanApi = {
  getLabs: (params?: DateFilterParams) =>
    apiClient.get('/labs', { params }),

  getLabMetrics: (params?: DateFilterParams) =>
    apiClient.get('/labs/metrics', { params }),

  getScanCenters: (params?: DateFilterParams) =>
    apiClient.get('/scancenters', { params }),

  getScanCenterMetrics: (params?: DateFilterParams) =>
    apiClient.get('/scancenters/metrics', { params }),

  getCollectors: (params?: CollectorFilterParams) =>
    apiClient.get('/collectors', { params }),

  getCollectorById: (collectorId: string, params?: DateFilterParams) =>
    apiClient.get(`/collectors/${encodeURIComponent(collectorId)}`, { params }),

  getCollectorsByLab: (labId: string, params?: DateFilterParams) =>
    apiClient.get(`/collectors/lab/${encodeURIComponent(labId)}`, { params }),

  getAppointments: (params?: DateFilterParams) =>
    apiClient.get('/bookings/appointments', { params }),

  getAppointmentById: (appointmentId: string, params?: DateFilterParams) =>
    apiClient.get(`/bookings/appointments/${encodeURIComponent(appointmentId)}`, {
      params,
    }),

  getHomeCollections: (params?: DateFilterParams) =>
    apiClient.get('/bookings/home-collections', { params }),

  getHomeCollectionById: (homeCollectionId: string, params?: DateFilterParams) =>
    apiClient.get(
      `/bookings/home-collections/${encodeURIComponent(homeCollectionId)}`,
      { params },
    ),
};

export default labScanApi;