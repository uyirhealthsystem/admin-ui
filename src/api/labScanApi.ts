import apiClient, { labScanAdminClient } from './client';
import { DateFilterParams } from './dashboardApi';

export type CollectorFilterParams = DateFilterParams & {
  type?: string;
  status?: string;
  labId?: string;
};

export type CreateCollectionPointPayload = {
  districtId: string;
  name: string;
  address: string;
  phone?: string;
  latitude: number;
  longitude: number;
  operatingHours?: string;
  managerUserId?: string;
  isActive?: boolean;
};

export type AssignCollectionPointAgentPayload = {
  userId: string;
  name?: string;
  phone?: string;
  address?: string;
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

  // Collection Points & Agent Mapping (direct /api/v1/labscan routes)
  getCollectionPoints: (params?: DateFilterParams & { status?: string }) =>
    labScanAdminClient.get('/collection-points', { params }),

  createCollectionPoint: (payload: CreateCollectionPointPayload) =>
    labScanAdminClient.post('/collection-points', payload),

  getPendingCollectionPointAgents: (params?: DateFilterParams) =>
    labScanAdminClient.get('/admin/collection-point-agents/pending', { params }),

  getCollectionPointAgents: (collectionPointId: string) =>
    labScanAdminClient.get(
      `/collection-points/${encodeURIComponent(collectionPointId)}/agents`,
    ),

  assignCollectionPointAgent: (
    collectionPointId: string,
    payload: AssignCollectionPointAgentPayload,
  ) =>
    labScanAdminClient.post(
      `/collection-points/${encodeURIComponent(collectionPointId)}/agents`,
      payload,
    ),

  removeCollectionPointAgent: (collectionPointId: string, userId: string) =>
    labScanAdminClient.delete(
      `/collection-points/${encodeURIComponent(collectionPointId)}/agents/${encodeURIComponent(userId)}`,
    ),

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