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
import {
  Ambulance,
  ArrowRight,
  ChevronLeft,
  FlaskConical,
  HeartHandshake,
  HeartPulse,
  Home,
  Hospital,
  ScanLine,
  Syringe,
  UserCheck,
  Users,
} from 'lucide-react-native';
import { dashboardApi } from '../api/dashboardApi';
import { entitiesApi } from '../api/entitiesApi';
import { labScanApi } from '../api/labScanApi';
import { analyticsApi } from '../api/analyticsApi';
import { useAdmin } from '../verifications/context/AdminContext';
import { LabScansScreen } from '../sheet/screens/LabScansScreen';
import { HealthPartnersScreen } from '../sheet/screens/HealthPartnersScreen';
import { ProsScreen } from '../sheet/screens/ProsScreen';
import { HospitalsEcgScreen } from '../sheet/screens/HospitalsEcgScreen';

type ServiceKey =
  | 'labs'
  | 'scanCenters'
  | 'collectors'
  | 'pros'
  | 'ecgProviders'
  | 'healthPartners'
  | 'hospitals'
  | 'ambulances'
  | 'hbc'
  | 'workforce';

type SubScreenKey =
  | null
  | 'labscan'
  | 'healthPartners'
  | 'pros'
  | 'hospitals'
  | 'ecgProviders';

interface ServiceConfig {
  key: ServiceKey;
  title: string;
  subtitle: string;
  accent: string;
  bg: string;
}

const SERVICE_CATALOG: ServiceConfig[] = [
  {
    key: 'labs',
    title: 'Diagnostic Labs',
    subtitle: 'Pathology & lab centers',
    accent: '#7C3AED',
    bg: '#F3E8FF',
  },
  {
    key: 'scanCenters',
    title: 'Scan Centers',
    subtitle: 'Radiology & imaging',
    accent: '#2563EB',
    bg: '#EFF6FF',
  },
  {
    key: 'collectors',
    title: 'Sample Collectors',
    subtitle: 'Lab & independent phlebotomists',
    accent: '#0D9488',
    bg: '#F0FDFA',
  },
  {
    key: 'pros',
    title: 'PROs',
    subtitle: 'Public relations & field officers',
    accent: '#059669',
    bg: '#ECFDF5',
  },
  {
    key: 'ecgProviders',
    title: 'ECG Providers',
    subtitle: 'Mobile & center ECG units',
    accent: '#DC2626',
    bg: '#FEF2F2',
  },
  {
    key: 'healthPartners',
    title: 'Health Partners',
    subtitle: 'Block & community partners',
    accent: '#D97706',
    bg: '#FFFBEB',
  },
  {
    key: 'hospitals',
    title: 'Hospitals',
    subtitle: 'Empaneled hospitals & beds',
    accent: '#4F46E5',
    bg: '#EEF2FF',
  },
  {
    key: 'ambulances',
    title: 'Ambulances',
    subtitle: 'Fleet & emergency dispatch',
    accent: '#E11D48',
    bg: '#FFF1F2',
  },
  {
    key: 'hbc',
    title: 'Home Based Care',
    subtitle: 'Home nursing & care visits',
    accent: '#0891B2',
    bg: '#ECFEFF',
  },
  {
    key: 'workforce',
    title: 'Workforce',
    subtitle: 'Field staff & operations',
    accent: '#475569',
    bg: '#F1F5F9',
  },
];

function extractArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.records)) return payload.records;
  if (Array.isArray(payload?.ambulances)) return payload.ambulances;
  if (Array.isArray(payload?.districts)) return payload.districts;
  return [];
}

function toCount(val: any): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (Array.isArray(val)) return val.length;
  if (val && typeof val === 'object') {
    const n = Number(
      val.total ??
        val.totalCount ??
        val.totalLabs ??
        val.totalScanCenters ??
        val.totalCollectors ??
        val.totalPros ??
        val.totalHospitals ??
        val.totalAmbulances ??
        val.count ??
        0,
    );
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function renderIcon(key: ServiceKey, color: string) {
  switch (key) {
    case 'labs':
      return <FlaskConical size={20} color={color} />;
    case 'scanCenters':
      return <ScanLine size={20} color={color} />;
    case 'collectors':
      return <UserCheck size={20} color={color} />;
    case 'pros':
      return <Syringe size={20} color={color} />;
    case 'ecgProviders':
      return <HeartPulse size={20} color={color} />;
    case 'healthPartners':
      return <HeartHandshake size={20} color={color} />;
    case 'hospitals':
      return <Hospital size={20} color={color} />;
    case 'ambulances':
      return <Ambulance size={20} color={color} />;
    case 'hbc':
      return <Home size={20} color={color} />;
    case 'workforce':
      return <Users size={20} color={color} />;
  }
}

export function ServicesHubScreen() {
  const { activeDistrict } = useAdmin();

  const [counts, setCounts] = useState<Record<ServiceKey, number>>({
    labs: 0,
    scanCenters: 0,
    collectors: 0,
    pros: 0,
    ecgProviders: 0,
    healthPartners: 0,
    hospitals: 0,
    ambulances: 0,
    hbc: 0,
    workforce: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeSubScreen, setActiveSubScreen] = useState<SubScreenKey>(null);
  const [selectedService, setSelectedService] = useState<ServiceConfig | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailItems, setDetailItems] = useState<any[]>([]);
  const [detailSummary, setDetailSummary] = useState<Record<string, any> | null>(null);

  const districtParam =
    activeDistrict && activeDistrict !== 'ALL' ? { districtId: activeDistrict } : undefined;

  const loadHubCounts = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        const [
          distStatsRes,
          svcStatsRes,
          collectorsRes,
          hbcRes,
          workforceRes,
          ambulanceRes,
        ] = await Promise.all([
          dashboardApi.getDistrictStatistics(districtParam).catch(() => null),
          dashboardApi.getServiceStatistics(districtParam).catch(() => null),
          labScanApi.getCollectors(districtParam).catch(() => null),
          analyticsApi.getHbc('overview', districtParam).catch(() => null),
          analyticsApi.getWorkforce('overview', districtParam).catch(() => null),
          analyticsApi.getAmbulance('summary', districtParam).catch(() => null),
        ]);

        const distServices =
          distStatsRes?.data?.data?.services ?? distStatsRes?.data?.services ?? {};
        const svcServices =
          svcStatsRes?.data?.data?.services ??
          svcStatsRes?.data?.services ??
          svcStatsRes?.data?.data ??
          {};

        const merged = { ...svcServices, ...distServices };
        const collectorsArr = extractArray(collectorsRes?.data);
        const hbcData = hbcRes?.data?.data ?? hbcRes?.data ?? {};
        const workforceData = workforceRes?.data?.data ?? workforceRes?.data ?? {};
        const ambulanceData = ambulanceRes?.data?.data ?? ambulanceRes?.data ?? {};

        setCounts({
          labs: toCount(merged.labs),
          scanCenters: toCount(merged.scanCenters),
          collectors: collectorsArr.length || toCount(merged.collectors),
          pros: toCount(merged.pros),
          ecgProviders: toCount(merged.ecgProviders),
          healthPartners: toCount(merged.healthPartners),
          hospitals: toCount(merged.hospitals),
          ambulances: toCount(ambulanceData) || toCount(merged.ambulances),
          hbc: toCount(hbcData) || toCount(merged.hbc),
          workforce: toCount(workforceData) || toCount(merged.workforce),
        });

        if (!distStatsRes && !svcStatsRes) {
          setErrorMsg('Could not load district service counts.');
        }
      } catch (err: any) {
        setErrorMsg(err?.response?.data?.message || err?.message || 'Failed to load services');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeDistrict],
  );

  useEffect(() => {
    loadHubCounts(false);
  }, [loadHubCounts]);

  const handleOpenService = async (service: ServiceConfig) => {
    if (
      service.key === 'labs' ||
      service.key === 'scanCenters' ||
      service.key === 'collectors'
    ) {
      setActiveSubScreen('labscan');
      return;
    }

    if (service.key === 'healthPartners') {
      setActiveSubScreen('healthPartners');
      return;
    }

    if (service.key === 'pros') {
      setActiveSubScreen('pros');
      return;
    }

    if (service.key === 'hospitals' || service.key === 'ecgProviders') {
      setActiveSubScreen(service.key);
      return;
    }

    setSelectedService(service);
    setDetailLoading(true);
    setDetailItems([]);
    setDetailSummary(null);

    try {
      switch (service.key) {
        case 'ambulances': {
          const [listRes, summaryRes] = await Promise.all([
            entitiesApi.getAmbulances(districtParam).catch(() => null),
            analyticsApi.getAmbulance('summary', districtParam).catch(() => null),
          ]);
          setDetailItems(extractArray(listRes?.data));
          setDetailSummary(summaryRes?.data?.data ?? summaryRes?.data ?? null);
          break;
        }
        case 'hbc': {
          const [overviewRes, districtsRes] = await Promise.all([
            analyticsApi.getHbc('overview', districtParam).catch(() => null),
            analyticsApi.getHbc('districts', districtParam).catch(() => null),
          ]);
          setDetailItems(extractArray(districtsRes?.data));
          setDetailSummary(overviewRes?.data?.data ?? overviewRes?.data ?? null);
          break;
        }
        case 'workforce': {
          const [overviewRes, districtsRes] = await Promise.all([
            analyticsApi.getWorkforce('overview', districtParam).catch(() => null),
            analyticsApi.getWorkforce('districts', districtParam).catch(() => null),
          ]);
          setDetailItems(extractArray(districtsRes?.data));
          setDetailSummary(overviewRes?.data?.data ?? overviewRes?.data ?? null);
          break;
        }
      }
    } finally {
      setDetailLoading(false);
    }
  };

  if (activeSubScreen === 'labscan') {
    return <LabScansScreen onBack={() => setActiveSubScreen(null)} />;
  }

  if (activeSubScreen === 'healthPartners') {
    return <HealthPartnersScreen onBack={() => setActiveSubScreen(null)} />;
  }

  if (activeSubScreen === 'pros') {
    return <ProsScreen onBack={() => setActiveSubScreen(null)} />;
  }

  if (activeSubScreen === 'hospitals' || activeSubScreen === 'ecgProviders') {
    return (
      <HospitalsEcgScreen
        initialTab={activeSubScreen === 'ecgProviders' ? 'ecg' : 'hospitals'}
        onBack={() => setActiveSubScreen(null)}
      />
    );
  }

  if (selectedService) {
    const summaryEntries = detailSummary
      ? Object.entries(detailSummary)
          .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
          .slice(0, 6)
      : [];

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.detailHeader}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => setSelectedService(null)}
          >
            <ChevronLeft size={20} color="#0F172A" />
            <Text style={styles.backText}>All Services</Text>
          </TouchableOpacity>
          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>{selectedService.title}</Text>
            <Text style={styles.subtitle}>District: {activeDistrict || 'ALL'}</Text>
          </View>
        </View>

        {detailLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#0F766E" />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            {summaryEntries.length > 0 ? (
              <View style={styles.summaryGrid}>
                {summaryEntries.map(([key, val]) => (
                  <View key={key} style={styles.summaryCard}>
                    <Text style={styles.summaryValue}>{String(val)}</Text>
                    <Text style={styles.summaryLabel}>
                      {key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {detailItems.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  No {selectedService.title.toLowerCase()} records found for this district.
                </Text>
              </View>
            ) : (
              detailItems.map((item, idx) => {
                const id =
                  item?.id ||
                  item?._id ||
                  item?.ambulanceId ||
                  item?.districtId ||
                  `row-${idx}`;
                const title =
                  item?.vehicleNumber ||
                  item?.registrationNumber ||
                  item?.districtName ||
                  item?.district ||
                  item?.name ||
                  `Record #${idx + 1}`;
                const status =
                  item?.status ||
                  item?.availabilityStatus ||
                  (item?.isActive === true ? 'ACTIVE' : undefined);
                const sub =
                  item?.district || item?.city || item?.address || item?.phone || '';

                return (
                  <View key={String(id)} style={styles.recordCard}>
                    <View style={styles.recordTop}>
                      <Text style={styles.recordTitle}>{String(title)}</Text>
                      {status ? (
                        <Text style={styles.statusBadge}>{String(status)}</Text>
                      ) : null}
                    </View>
                    <Text style={styles.recordMeta}>ID: {String(id)}</Text>
                    {sub ? <Text style={styles.recordMeta}>{String(sub)}</Text> : null}
                  </View>
                );
              })
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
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
              onRefresh={() => loadHubCounts(true)}
            />
          }
        >
          <View style={styles.hubHeader}>
            <Text style={styles.title}>District Services Hub</Text>
            <Text style={styles.subtitle}>Active Scope: {activeDistrict || 'ALL'}</Text>
          </View>

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <View style={styles.grid}>
            {SERVICE_CATALOG.map((svc) => (
              <TouchableOpacity
                key={svc.key}
                style={styles.serviceCard}
                onPress={() => handleOpenService(svc)}
                activeOpacity={0.8}
              >
                <View style={styles.cardTop}>
                  <View style={[styles.iconBox, { backgroundColor: svc.bg }]}>
                    {renderIcon(svc.key, svc.accent)}
                  </View>
                  <Text style={styles.countText}>{counts[svc.key]}</Text>
                </View>

                <Text style={styles.serviceTitle}>{svc.title}</Text>
                <Text style={styles.serviceSubtitle}>{svc.subtitle}</Text>

                <View style={styles.cardFooter}>
                  <Text style={[styles.exploreText, { color: svc.accent }]}>
                    View details
                  </Text>
                  <ArrowRight size={14} color={svc.accent} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export default ServicesHubScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 28 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  hubHeader: { marginBottom: 14 },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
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
  headerTextWrap: { flex: 1 },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 2 },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '600' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  serviceCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  serviceTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  serviceSubtitle: { fontSize: 11, color: '#64748B', marginTop: 2, minHeight: 28 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  exploreText: { fontSize: 12, fontWeight: '700' },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  summaryCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  summaryValue: { fontSize: 18, fontWeight: '800', color: '#0F766E' },
  summaryLabel: { fontSize: 11, color: '#64748B', marginTop: 2 },
  recordCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  recordTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recordTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', flex: 1, marginRight: 8 },
  statusBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F766E',
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  recordMeta: { fontSize: 12, color: '#64748B', marginTop: 4 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center' },
});