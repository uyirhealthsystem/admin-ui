import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ChevronLeft, HeartPulse, Hospital } from 'lucide-react-native';
import { entitiesApi } from '../../api/entitiesApi';
import { analyticsApi } from '../../api/analyticsApi';
import { useAdmin } from '../../verifications/context/AdminContext';

type TabKey = 'hospitals' | 'ecg';

interface HospitalsEcgScreenProps {
  initialTab?: TabKey;
  onBack?: () => void;
}

function extractArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.hospitals)) return payload.hospitals;
  if (Array.isArray(payload?.ecgProviders)) return payload.ecgProviders;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

export function HospitalsEcgScreen({
  initialTab = 'hospitals',
  onBack,
}: HospitalsEcgScreenProps) {
  const { activeDistrict } = useAdmin();

  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [ecgProviders, setEcgProviders] = useState<any[]>([]);
  const [hospitalMetrics, setHospitalMetrics] = useState<Record<string, any> | null>(null);
  const [ecgMetrics, setEcgMetrics] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      const params =
        activeDistrict && activeDistrict !== 'ALL'
          ? { districtId: activeDistrict }
          : undefined;

      try {
        const [hospRes, hospMetricsRes, hospSummaryRes, ecgRes, ecgMetricsRes] =
          await Promise.all([
            entitiesApi.getHospitals(params).catch(() => null),
            entitiesApi.getHospitalMetrics(params).catch(() => null),
            analyticsApi
              .postHospital('summary', params ? { districtId: activeDistrict } : {})
              .catch(() => null),
            entitiesApi.getEcgProviders(params).catch(() => null),
            entitiesApi.getEcgProviderMetrics(params).catch(() => null),
          ]);

        setHospitals(extractArray(hospRes?.data));
        setEcgProviders(extractArray(ecgRes?.data));
        setHospitalMetrics({
          ...(hospSummaryRes?.data?.data ?? hospSummaryRes?.data ?? {}),
          ...(hospMetricsRes?.data?.data ?? hospMetricsRes?.data ?? {}),
        });
        setEcgMetrics(ecgMetricsRes?.data?.data ?? ecgMetricsRes?.data ?? null);

        if (!hospRes && !ecgRes) {
          setErrorMsg('Could not load Hospitals or ECG Providers.');
        }
      } catch (err: any) {
        setErrorMsg(
          err?.response?.data?.message ||
            err?.message ||
            'Failed to load provider data',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeDistrict],
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const activeMetrics = activeTab === 'hospitals' ? hospitalMetrics : ecgMetrics;
  const kpis = activeMetrics
    ? Object.entries(activeMetrics)
        .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
        .slice(0, 4)
    : [];

  const list = activeTab === 'hospitals' ? hospitals : ecgProviders;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        {onBack ? (
          <TouchableOpacity style={styles.backBtn} onPress={onBack}>
            <ChevronLeft size={20} color="#0F172A" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Hospitals & ECG</Text>
          <Text style={styles.subtitle}>District: {activeDistrict || 'ALL'}</Text>
        </View>
      </View>

      {kpis.length > 0 ? (
        <View style={styles.kpiRow}>
          {kpis.map(([k, v]) => (
            <View key={k} style={styles.kpiCard}>
              <Text style={styles.kpiVal}>{String(v)}</Text>
              <Text style={styles.kpiLabel}>
                {k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'hospitals' && styles.tabBtnActive]}
          onPress={() => setActiveTab('hospitals')}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'hospitals' && styles.tabTextActive,
            ]}
          >
            Hospitals ({hospitals.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'ecg' && styles.tabBtnActive]}
          onPress={() => setActiveTab('ecg')}
        >
          <Text style={[styles.tabText, activeTab === 'ecg' && styles.tabTextActive]}>
            ECG Providers ({ecgProviders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0F766E" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
            />
          }
        >
          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {list.length === 0 ? (
            <View style={styles.emptyCard}>
              {activeTab === 'hospitals' ? (
                <Hospital size={22} color="#94A3B8" />
              ) : (
                <HeartPulse size={22} color="#94A3B8" />
              )}
              <Text style={styles.emptyText}>
                No {activeTab === 'hospitals' ? 'hospitals' : 'ECG providers'} found.
              </Text>
            </View>
          ) : (
            list.map((item: any, idx: number) => {
              const id = String(
                item?.hospitalId ?? item?.providerId ?? item?.id ?? item?._id ?? `row-${idx}`,
              );
              const name = String(
                item?.hospitalName ?? item?.name ?? item?.providerName ?? `Provider #${idx + 1}`,
              );
              const status = String(item?.status ?? 'ACTIVE');

              return (
                <View key={id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>{name}</Text>
                    <Text style={styles.badge}>{status}</Text>
                  </View>
                  <Text style={styles.cardMeta}>ID: {id}</Text>
                  {item?.address || item?.city || item?.district ? (
                    <Text style={styles.cardMeta}>
                      Location: {String(item.address ?? item.city ?? item.district)}
                    </Text>
                  ) : null}
                  {item?.phone || item?.contactNumber ? (
                    <Text style={styles.cardMeta}>
                      Phone: {String(item.phone ?? item.contactNumber)}
                    </Text>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export default HospitalsEcgScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  backText: { fontSize: 13, fontWeight: '600', color: '#0F172A', marginLeft: 2 },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 2 },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiVal: { fontSize: 18, fontWeight: '800', color: '#4F46E5' },
  kpiLabel: { fontSize: 11, color: '#64748B', marginTop: 2 },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: '#0F766E' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  tabTextActive: { color: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { paddingHorizontal: 16, paddingBottom: 28, gap: 10 },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '600' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F46E5',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  cardMeta: { fontSize: 12, color: '#64748B', marginTop: 4 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 8,
  },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center' },
});