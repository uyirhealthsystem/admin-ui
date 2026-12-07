import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { adminApi } from '../../api/adminApi';
import { AdminUser } from '../../types/admin';

interface AdminContextValue {
  admin: AdminUser | null;
  loading: boolean;
  activeDistrict: string;
  setActiveDistrict: (district: string) => Promise<void>;
  loginWithToken: (token?: string, userId?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | undefined>(undefined);

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeDistrict, setDistrictState] = useState<string>('ALL');

  const fetchProfile = async (currentDistrict?: string) => {
    const res = await adminApi.getMyAdmin();
    const data = res.data?.data ?? res.data ?? {};

    const districts: string[] = Array.isArray(data.assignedDistricts)
      ? data.assignedDistricts
      : data.districtId
        ? [data.districtId]
        : data.district
          ? [data.district]
          : ['Chennai'];

    setAdmin({
      id: data.adminId || data.id,
      name: data.name || data.fullName || 'UYIR Admin',
      email: data.email || '',
      phone: data.phone || '',
      employeeCode: data.userId || data.employeeCode || data.adminId || data.id,
      assignedModules: data.assignedModules || [
        'ECG',
        'LAB_SCAN',
        'SAMPLE_COLLECTION',
        'AMBULANCE',
      ],
      assignedDistricts: districts,
    });

    const savedDistrict = currentDistrict ?? (await AsyncStorage.getItem('uyir_active_district'));
    if (!savedDistrict && districts.length === 1) {
      setDistrictState(districts[0]);
      await AsyncStorage.setItem('uyir_active_district', districts[0]);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedUserId, savedDistrict] = await Promise.all([
          AsyncStorage.getItem('uyir_admin_token'),
          AsyncStorage.getItem('uyir_admin_user_id'),
          AsyncStorage.getItem('uyir_active_district'),
        ]);

        if (savedDistrict) {
          setDistrictState(savedDistrict);
        }

        if (savedToken || savedUserId) {
          await fetchProfile(savedDistrict ?? undefined);
        }
      } catch {
        setAdmin(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const loginWithToken = async (token?: string, userId?: string) => {
    setLoading(true);
    try {
      if (token && token.trim()) {
        await AsyncStorage.setItem('uyir_admin_token', token.trim());
      } else {
        await AsyncStorage.removeItem('uyir_admin_token');
      }

      if (userId && userId.trim()) {
        await AsyncStorage.setItem('uyir_admin_user_id', userId.trim());
      }

      await fetchProfile();
    } catch (err) {
      setAdmin(null);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const setActiveDistrict = async (district: string) => {
    const trimmed = district.trim() || 'ALL';
    setDistrictState(trimmed);
    await AsyncStorage.setItem('uyir_active_district', trimmed);
  };

  const logout = async () => {
    try {
      await Promise.all([
        AsyncStorage.removeItem('uyir_admin_token'),
        AsyncStorage.removeItem('uyir_admin_user_id'),
        AsyncStorage.removeItem('uyir_active_district'),
      ]);
    } finally {
      setAdmin(null);
      setDistrictState('ALL');
    }
  };

  return (
    <AdminContext.Provider
      value={{ admin, loading, activeDistrict, setActiveDistrict, loginWithToken, logout }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
};