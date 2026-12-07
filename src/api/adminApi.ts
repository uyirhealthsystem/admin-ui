import { apiClient } from './client';

function client() {
  if (!apiClient || typeof apiClient.get !== 'function') {
    throw new Error('apiClient is undefined. Check src/api/client.ts for circular imports.');
  }
  return apiClient;
}

export const adminApi = {
  // Admin profile & management (/api/v1/admin/...)
  getMyAdmin: () => client().get('/me'),
  getAdminById: (adminId: string) => client().get(`/${adminId}`),
  listAdmins: () => client().get('/admins'),
  createAdmin: (payload: Record<string, unknown>) => client().post('/admin', payload),
  updateAdmin: (adminId: string, payload: Record<string, unknown>) =>
    client().patch(`/admin/${adminId}`, payload),

  // Dashboard metrics & statistics
  getOverallDashboardMetrics: () => client().get('/dashboard/metrics'),
  getServiceStatistics: () => client().get('/dashboard/service-statistics'),
  getDistrictStatistics: () => client().get('/dashboard/district-statistics'),

  // Providers & service verticals
  getPros: (params?: Record<string, unknown>) => client().get('/pros', { params }),
  getProsLeaderboard: () => client().get('/prosleaderboard'),
  getProMetrics: () => client().get('/pros/metrics'),
  getLabs: (params?: Record<string, unknown>) => client().get('/labs', { params }),
  getLabMetrics: () => client().get('/labs/metrics'),
  getScanCenters: (params?: Record<string, unknown>) =>
    client().get('/scancenters', { params }),
  getScanCenterMetrics: () => client().get('/scancenters/metrics'),
  getEcgProviders: (params?: Record<string, unknown>) =>
    client().get('/ecgproviders', { params }),
  getEcgProviderMetrics: () => client().get('/ecgproviders/metrics'),
  getHealthPartners: () => client().get('/healthpartners'),
  getHospitals: () => client().get('/hospitals'),
  getHospitalMetrics: () => client().get('/hospitals/metrics'),
  getAmbulances: () => client().get('/ambulances'),

  // Bookings
  getAppointments: (params?: Record<string, unknown>) =>
    client().get('/bookings/appointments', { params }),
  getAppointmentById: (appointmentId: string) =>
    client().get(`/bookings/appointments/${appointmentId}`),
  getHomeCollections: (params?: Record<string, unknown>) =>
    client().get('/bookings/home-collections', { params }),
  getHomeCollectionById: (homeCollectionId: string) =>
    client().get(`/bookings/home-collections/${homeCollectionId}`),
};