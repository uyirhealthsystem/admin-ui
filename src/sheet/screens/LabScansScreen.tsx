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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronLeft } from 'lucide-react-native';
import { labScanApi } from '../../api/labScanApi';
import { dashboardApi } from '../../api/dashboardApi';

type TabKey = 'services' | 'labs' | 'scans' | 'collectors';

interface ServiceStatItem {
  service: string;
  metrics: Record<string, any> | null;
}

interface LabScansScreenProps {
  onBack?: () => void;
}

function extractArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.labs)) return payload.labs;
  if (Array.isArray(payload?.scanCenters)) return payload.scanCenters;
  if (Array.isArray(payload?.collectors)) return payload.collectors;
  if (Array.isArray(payload?.data?.labs)) return payload.data.labs;
  if (Array.isArray(payload?.data?.scanCenters)) return payload.data.scanCenters;
  if (Array.isArray(payload?.data?.collectors)) return payload.data.collectors;
  return [];
}

function formatServiceSummary(metrics: any): {
  total: string;
  active: string;
  statusNote: string;
  isError: boolean;
} {
  if (!metrics) {
    return { total: '—', active: '—', statusNote: 'Not configured / No data', isError: false };
  }
  if (typeof metrics === 'object' && metrics.error) {
    return {
      total: '!',
      active: '!',
      statusNote: String(metrics.error),
      isError: true,
    };
  }

  const totalVal =
    metrics.total ??
    metrics.totalCount ??
    metrics.totalLabs ??
    metrics.totalScanCenters ??
    metrics.totalCollectors ??
    metrics.totalPros ??
    metrics.totalHospitals ??
    0;

  const activeVal =
    metrics.active ??
    metrics.activeCount ??
    metrics.activeLabs ??
    metrics.activeScanCenters ??
    metrics.activeCollectors ??
    metrics.activeBucketCount ??
    0;

  const extraEntries = Object.entries(metrics)
    .filter(
      ([k]) =>
        ![
          'total',
          'totalCount',
          'totalLabs',
          'totalScanCenters',
          'totalCollectors',
          'totalPros',
          'totalHospitals',
          'active',
          'activeCount',
          'activeLabs',
          'activeScanCenters',
          'activeCollectors',
        ].includes(k),
    )
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${String(v)}`);

  return {
    total: String(totalVal),
    active: String(activeVal),
    statusNote: extraEntries.length ? extraEntries.join(' · ') : 'Operational',
    isError: false,
  };
}

function getExtraFields(item: any): string[] {
  const lines: string[] = [];
  const collectorType = item?.collectorType || item?.type || item?.mode;
  if (collectorType) lines.push(`Type: ${String(collectorType)}`);

  const address =
    item?.address ||
    item?.fullAddress ||
    item?.streetAddress ||
    item?.location?.address ||
    item?.city ||
    item?.district;
  if (address) lines.push(`Location: ${String(address)}`);

  const phone = item?.phone || item?.contactNumber || item?.mobile || item?.contactPhone;
  if (phone) lines.push(`Phone: ${String(phone)}`);

  const email = item?.email || item?.contactEmail;
  if (email) lines.push(`Email: ${String(email)}`);

  const onboardedName =
    item?.onboardedBy?.name || item?.onboardedByName || item?.createdBy;
  if (onboardedName) lines.push(`Onboarded by: ${String(onboardedName)}`);

  return lines;
}

export function LabScansScreen({ onBack }: LabScansScreenProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('labs');
  const [districtId, setDistrictId] = useState<string>('Chennai');
  const [labs, setLabs] = useState<any[]>([]);
  const [scanCenters, setScanCenters] = useState<any[]>([]);
  const [collectors, setCollectors] = useState<any[]>([]);
  const [serviceStats, setServiceStats] = useState<ServiceStatItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleBackPress = () => {
    if (activeTab !== 'services') {
      setActiveTab('services');
      return;
    }
    if (onBack) {
      onBack();
    }
  };

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMessage(null);

    try {
      const savedDistrict = await AsyncStorage.getItem('uyir_active_district');
      const resolvedDistrict =
        savedDistrict && savedDistrict.trim() && savedDistrict.trim() !== 'ALL'
          ? savedDistrict.trim()
          : 'Chennai';
      setDistrictId(resolvedDistrict);

      const queryParams = { districtId: resolvedDistrict };
      const errors: string[] = [];

      const [labsRes, scansRes, collectorsRes, distStatsRes] = await Promise.all([
        labScanApi.getLabs(queryParams).catch((err: any) => {
          errors.push(`Labs: ${err?.response?.data?.message || err?.message || 'failed to fetch'}`);
          return null;
        }),
        labScanApi.getScanCenters(queryParams).catch((err: any) => {
          errors.push(`Scans: ${err?.response?.data?.message || err?.message || 'failed to fetch'}`);
          return null;
        }),
        labScanApi.getCollectors(queryParams).catch((err: any) => {
          errors.push(
            `Collectors: ${err?.response?.data?.message || err?.message || 'failed to fetch'}`,
          );
          return null;
        }),
        dashboardApi.getDistrictStatistics(queryParams).catch(() => null),
      ]);

      setLabs(extractArray(labsRes?.data));
      setScanCenters(extractArray(scansRes?.data));
      setCollectors(extractArray(collectorsRes?.data));

      const distData = distStatsRes?.data?.data ?? distStatsRes?.data;
      if (distData?.services && typeof distData.services === 'object') {
        const list: ServiceStatItem[] = Object.entries(distData.services).map(
          ([service, metrics]) => ({
            service,
            metrics: (metrics as Record<string, any>) ?? null,
          }),
        );
        setServiceStats(list);
      } else {
        setServiceStats([]);
      }

      if (errors.length > 0) {
        setErrorMessage(errors.join(' | '));
      }
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Failed to load labscan data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const currentItems =
    activeTab === 'labs' ? labs : activeTab === 'scans' ? scanCenters : collectors;

  const activeCount = currentItems.filter((item: any) => {
    const st = String(item?.status || item?.activeStatus || '').toUpperCase();
    return (
      st === 'ACTIVE' ||
      st === 'APPROVED' ||
      st === 'VERIFIED' ||
      st === 'AVAILABLE' ||
      item?.isActive === true ||
      item?.isAvailable === true
    );
  }).length;

  const inactiveCount = Math.max(0, currentItems.length - activeCount);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={handleBackPress}>
          <ChevronLeft size={20} color="#0F172A" />
          <Text style={styles.backText}>
            {activeTab !== 'services' ? 'Services' : 'Back'}
          </Text>
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.title}>Lab, Scan & Collectors</Text>
          <Text style={styles.subtitle}>District: {districtId}</Text>
        </View>
      </View>

      {activeTab !== 'services' ? (
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <Text style={styles.metricValue}>{currentItems.length}</Text>
            <Text style={styles.metricLabel}>Total</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricValue}>{activeCount}</Text>
            <Text style={styles.metricLabel}>Active</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricValue}>{inactiveCount}</Text>
            <Text style={styles.metricLabel}>Other / Inactive</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'labs' && styles.tabBtnActive]}
          onPress={() => setActiveTab('labs')}
        >
          <Text style={[styles.tabText, activeTab === 'labs' && styles.tabTextActive]}>
            Labs ({labs.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'scans' && styles.tabBtnActive]}
          onPress={() => setActiveTab('scans')}
        >
          <Text style={[styles.tabText, activeTab === 'scans' && styles.tabTextActive]}>
            Scans ({scanCenters.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'collectors' && styles.tabBtnActive]}
          onPress={() => setActiveTab('collectors')}
        >
          <Text style={[styles.tabText, activeTab === 'collectors' && styles.tabTextActive]}>
            Collectors ({collectors.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'services' && styles.tabBtnActive]}
          onPress={() => setActiveTab('services')}
        >
          <Text style={[styles.tabText, activeTab === 'services' && styles.tabTextActive]}>
            Services ({serviceStats.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#0F766E" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} />
          }
        >
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={() => loadData(false)}>
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {activeTab === 'services' ? (
            serviceStats.length === 0 ? (
              <View style={styles.centerBox}>
                <Text style={styles.emptyText}>No service-wise metrics available.</Text>
              </View>
            ) : (
              serviceStats.map((entry) => {
                const summary = formatServiceSummary(entry.metrics);
                return (
                  <View key={entry.service} style={styles.card}>
                    <View style={styles.cardTop}>
                      <Text style={styles.cardTitle}>{entry.service}</Text>
                      <Text
                        style={[
                          styles.statusBadge,
                          summary.isError ? styles.errorBadge : null,
                        ]}
                      >
                        {summary.isError ? 'ERROR' : `Total: ${summary.total}`}
                      </Text>
                    </View>
                    <Text style={styles.cardMeta}>Active: {summary.active}</Text>
                    <Text
                      style={[
                        styles.cardMeta,
                        summary.isError ? styles.errorDetail : null,
                      ]}
                    >
                      {summary.statusNote}
                    </Text>
                  </View>
                );
              })
            )
          ) : currentItems.length === 0 ? (
            <View style={styles.centerBox}>
              <Text style={styles.emptyText}>
                No {activeTab === 'labs' ? 'labs' : activeTab === 'scans' ? 'scan centers' : 'collectors'} found for {districtId}.
              </Text>
            </View>
          ) : (
            currentItems.map((item: any, index: number) => {
              const id =
                item?.collectorId ||
                item?.labId ||
                item?.scanCenterId ||
                item?.id ||
                item?._id ||
                `item-${index}`;
              const name =
                item?.collectorName ||
                item?.fullName ||
                item?.labName ||
                item?.scanCenterName ||
                item?.name ||
                item?.centerName ||
                'Unnamed Record';
              const status =
                item?.status ||
                item?.verificationStatus ||
                item?.availabilityStatus ||
                (item?.isActive === true
                  ? 'ACTIVE'
                  : item?.isActive === false
                    ? 'INACTIVE'
                    : 'UNKNOWN');
              const details = getExtraFields(item);

              return (
                <View key={String(id)} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>{String(name)}</Text>
                    <Text style={styles.statusBadge}>{String(status)}</Text>
                  </View>
                  <Text style={styles.cardMeta}>ID: {String(id)}</Text>
                  {details.map((line) => (
                    <Text key={line} style={styles.cardMeta}>
                      {line}
                    </Text>
                  ))}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export default LabScansScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  backText: { fontSize: 13, fontWeight: '600', color: '#0F172A', marginLeft: 2 },
  headerTextWrap: { flex: 1 },
  title: { fontSize: 20, fontWeight: '700', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#475569', marginTop: 2 },
  metricsRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginVertical: 8 },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  metricValue: { fontSize: 18, fontWeight: '700', color: '#0F766E' },
  metricLabel: { fontSize: 12, color: '#64748B', marginTop: 2 },
  tabsRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, marginBottom: 8 },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: '#0F766E' },
  tabText: { fontSize: 11, fontWeight: '600', color: '#334155' },
  tabTextActive: { color: '#FFFFFF' },
  listContent: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', flex: 1, marginRight: 8 },
  statusBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F766E',
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  errorBadge: {
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
  },
  cardMeta: { fontSize: 12, color: '#64748B', marginTop: 4 },
  errorDetail: { color: '#B91C1C' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyText: { fontSize: 14, color: '#64748B', textAlign: 'center' },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  errorText: { fontSize: 13, color: '#B91C1C' },
  retryBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: '#B91C1C',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
});