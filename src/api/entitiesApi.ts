import apiClient from './client';
import { DateFilterParams } from './dashboardApi';

export const entitiesApi = {
  getPros: (params?: DateFilterParams) =>
    apiClient.get('/pros', { params }),

  getProsLeaderboard: (params?: DateFilterParams) =>
    apiClient.get('/prosleaderboard', { params }),

  getProMetrics: (params?: DateFilterParams) =>
    apiClient.get('/pros/metrics', { params }),

  getEcgProviders: (params?: DateFilterParams) =>
    apiClient.get('/ecgproviders', { params }),

  getEcgProviderMetrics: (params?: DateFilterParams) =>
    apiClient.get('/ecgproviders/metrics', { params }),

  getHealthPartners: (params?: DateFilterParams) =>
    apiClient.get('/healthpartners', { params }),

  getHospitals: (params?: DateFilterParams) =>
    apiClient.get('/hospitals', { params }),

  getHospitalMetrics: (params?: DateFilterParams) =>
    apiClient.get('/hospitals/metrics', { params }),

  getAmbulances: (params?: DateFilterParams) =>
    apiClient.get('/ambulances', { params }),
};

export default entitiesApi;