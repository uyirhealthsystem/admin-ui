export type ServiceModule = 'ECG' | 'LAB_SCAN' | 'SAMPLE_COLLECTION' | 'AMBULANCE';

export type MainTab = 'DASHBOARD' | 'SERVICES' | 'BOOKINGS' | 'VERIFY' | 'MORE';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  employeeCode: string;
  assignedModules: ServiceModule[];
  assignedDistricts: string[];
}

export interface PendingVerificationItem {
  id: string;
  name: string;
  category: 'Lab' | 'Scan Center' | 'ECG Provider' | 'Sample Collector' | 'Ambulance Vehicle';
  subType?: string; // e.g., 'LAB' | 'INDEPENDENT'
  district: string;
  submittedAt: string;
  documents: { label: string; docNumber: string; verified: boolean }[];
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
}