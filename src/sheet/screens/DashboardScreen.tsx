import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Activity,
  Ambulance,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FlaskConical,
  HeartHandshake,
  Hospital,
  ScanLine,
  Syringe,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react-native';
import { dashboardApi } from '../../api/dashboardApi';
import { analyticsApi } from '../../api/analyticsApi';
import { useAdmin } from '../../verifications/context/AdminContext';
import { COLORS } from '../../theme/colors';
import { MainTab } from '../../types/admin';

interface DashboardScreenProps {
  onNavigateTab?: (tab: MainTab) => void;
}

const SERVICE_LABELS: Record<string, string> = {
  pros: 'PROs',
  labs: 'Diagnostic Labs',
  scanCenters: 'Scan Centers',
  collectors: 'Sample Collectors',
  ecgProviders: 'ECG Providers',
  healthPartners: 'Health Partners',
  hospitals: 'Hospitals',
  ambulances: 'Ambulances',
  hbc: 'Home Based Care',
  workforce: 'Workforce',
};

function toNum(val: any, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function extractServiceTotal(metrics: any): number {
  if (typeof metrics === 'number') return toNum(metrics);
  if (Array.isArray(metrics)) return metrics.length;
  if (!metrics || typeof metrics !== 'object') return 0;
  return toNum(
    metrics.total ??
      metrics.totalCount ??
      metrics.totalLabs ??
      metrics.totalScanCenters ??
      metrics.totalCollectors ??
      metrics.totalPros ??
      metrics.totalHospitals ??
      metrics.totalAmbulances ??
      metrics.count ??
      0,
  );
}

function renderServiceIcon(key: string) {
  switch (key) {
    case 'pros':
      return <Syringe size={18} color="#0D9488" />;
    case 'scanCenters':
      return <ScanLine size={18} color="#0D9488" />;
    case 'collectors':
      return <UserCheck size={18} color="#0D9488" />;
    case 'hospitals':
      return <Hospital size={18} color="#0D9488" />;
    case 'ambulances':
      return <Ambulance size={18} color="#0D9488" />;
    case 'healthPartners':
      return <HeartHandshake size={18} color="#0D9488" />;
    default:
      return <FlaskConical size={18} color="#0D9488" />;
  }
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ onNavigateTab }) => {
  const { activeDistrict } = useAdmin();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [overview, setOverview] = useState({
    citizens: 0,
    providers: 0,
    labsAndScans: 0,
    totalBookings: 0,
  });

  const [bookingBreakdown, setBookingBreakdown] = useState({
    pending: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
  });

  const [serviceRows, setServiceRows] = useState<
    Array<{ key: string; label: string; count: number }>
  >([]);

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      const params =
        activeDistrict && activeDistrict !== 'ALL' ? { districtId: activeDistrict } : undefined;

      try {
        const [metricsRes, svcRes, distRes, usersRes] = await Promise.all([
          dashboardApi.getOverallMetrics(params).catch(() => null),
          dashboardApi.getServiceStatistics(params).catch(() => null),
          dashboardApi.getDistrictStatistics(params).catch(() => null),
          analyticsApi.getUsers('overview', params).catch(() => null),
        ]);

        const mRaw = metricsRes?.data?.data ?? metricsRes?.data ?? {};
        const distRaw = distRes?.data?.data ?? distRes?.data ?? {};
        const svcRaw = svcRes?.data?.data ?? svcRes?.data ?? {};
        const usersRaw = usersRes?.data?.data ?? usersRes?.data ?? {};

        const servicesObj: Record<string, any> =
          distRaw?.services && typeof distRaw.services === 'object'
            ? distRaw.services
            : svcRaw?.services && typeof svcRaw.services === 'object'
              ? svcRaw.services
              : typeof svcRaw === 'object' && !Array.isArray(svcRaw)
                ? svcRaw
                : {};

        const rows = Object.entries(servicesObj)
          .filter(([key]) => key !== 'districtId' && key !== 'status')
          .map(([key, val]) => ({
            key,
            label:
              SERVICE_LABELS[key] ||
              key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
            count: extractServiceTotal(val),
          }));

        setServiceRows(rows);

        const labsCount = extractServiceTotal(servicesObj.labs);
        const scansCount = extractServiceTotal(servicesObj.scanCenters);
        const collectorsCount = extractServiceTotal(servicesObj.collectors);
        const prosCount = extractServiceTotal(servicesObj.pros);
        const hospitalsCount = extractServiceTotal(servicesObj.hospitals);
        const hpCount = extractServiceTotal(servicesObj.healthPartners);

        const citizensVal = toNum(
          mRaw.totalCitizens ??
            mRaw.citizens ??
            mRaw.citizenCount ??
            mRaw.usersCount ??
            usersRaw.totalUsers ??
            usersRaw.total ??
            usersRaw.count,
          0,
        );

        const computedProviders =
          prosCount + labsCount + scansCount + collectorsCount + hospitalsCount + hpCount;

        const providersVal = toNum(
          mRaw.totalProviders ?? mRaw.providers ?? mRaw.providerCount,
          computedProviders,
        );

        const labsScansVal = toNum(
          mRaw.totalLabsAndScans ?? mRaw.labsAndScans,
          labsCount + scansCount,
        );

        const bookingsVal = toNum(
          mRaw.totalBookings ?? mRaw.bookings ?? mRaw.bookingCount,
          0,
        );

        setOverview({
          citizens: citizensVal,
          providers: providersVal,
          labsAndScans: labsScansVal,
          totalBookings: bookingsVal,
        });

        const bRaw = mRaw.bookingsBreakdown ?? mRaw.bookingStatus ?? mRaw.bookingsByStatus ?? mRaw;
        setBookingBreakdown({
          pending: toNum(bRaw.pending ?? bRaw.PENDING ?? bRaw.pendingBookings, 0),
          active: toNum(bRaw.active ?? bRaw.ACTIVE ?? bRaw.inProgress ?? bRaw.activeBookings, 0),
          completed: toNum(bRaw.completed ?? bRaw.COMPLETED ?? bRaw.completedBookings, 0),
          cancelled: toNum(bRaw.cancelled ?? bRaw.CANCELLED ?? bRaw.cancelledBookings, 0),
        });

        if (!metricsRes && !distRes && !svcRes && !usersRes) {
          setErrorMsg('Could not reach dashboard metrics endpoints.');
        }
      } catch (err: any) {
        setErrorMsg(err?.response?.data?.message || err?.message || 'Failed to load dashboard');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeDistrict],
  );

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  if (loading && !refreshing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.teal} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => loadDashboard(true)} />
      }
    >
      {errorMsg ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Platform Overview</Text>
      <View style={styles.grid}>
        <View style={styles.card}>
          <View style={[styles.iconBadge, { backgroundColor: '#EEF2FF' }]}>
            <Users size={18} color="#4F46E5" />
          </View>
          <Text style={styles.metricBig}>{overview.citizens}</Text>
          <Text style={styles.metricSub}>Total Citizens</Text>
        </View>

        <View style={styles.card}>
          <View style={[styles.iconBadge, { backgroundColor: '#ECFDF5' }]}>
            <Building2 size={18} color="#059669" />
          </View>
          <Text style={styles.metricBig}>{overview.providers}</Text>
          <Text style={styles.metricSub}>Providers</Text>
        </View>

        <TouchableOpacity
          style={styles.card}
          onPress={() => onNavigateTab?.('SERVICES')}
          activeOpacity={0.8}
        >
          <View style={[styles.iconBadge, { backgroundColor: '#F3E8FF' }]}>
            <FlaskConical size={18} color="#7C3AED" />
          </View>
          <Text style={styles.metricBig}>{overview.labsAndScans}</Text>
          <Text style={styles.metricSub}>Labs & Scans</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => onNavigateTab?.('BOOKINGS')}
          activeOpacity={0.8}
        >
          <View style={[styles.iconBadge, { backgroundColor: '#EFF6FF' }]}>
            <Calendar size={18} color="#2563EB" />
          </View>
          <Text style={styles.metricBig}>{overview.totalBookings}</Text>
          <Text style={styles.metricSub}>Total Bookings</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Booking Status Breakdown</Text>
      <View style={styles.grid}>
        <View style={[styles.statusCard, { backgroundColor: '#FFFBEB' }]}>
          <View style={styles.statusTop}>
            <Text style={[styles.statusLabel, { color: '#D97706' }]}>Pending</Text>
            <Clock size={16} color="#D97706" />
          </View>
          <Text style={[styles.statusValue, { color: '#D97706' }]}>{bookingBreakdown.pending}</Text>
        </View>

        <View style={[styles.statusCard, { backgroundColor: '#F0FDFA' }]}>
          <View style={styles.statusTop}>
            <Text style={[styles.statusLabel, { color: '#0D9488' }]}>Active</Text>
            <Activity size={16} color="#0D9488" />
          </View>
          <Text style={[styles.statusValue, { color: '#0D9488' }]}>{bookingBreakdown.active}</Text>
        </View>

        <View style={[styles.statusCard, { backgroundColor: '#ECFDF5' }]}>
          <View style={styles.statusTop}>
            <Text style={[styles.statusLabel, { color: '#16A34A' }]}>Completed</Text>
            <CheckCircle2 size={16} color="#16A34A" />
          </View>
          <Text style={[styles.statusValue, { color: '#16A34A' }]}>
            {bookingBreakdown.completed}
          </Text>
        </View>

        <View style={[styles.statusCard, { backgroundColor: '#FEF2F2' }]}>
          <View style={styles.statusTop}>
            <Text style={[styles.statusLabel, { color: '#DC2626' }]}>Cancelled</Text>
            <XCircle size={16} color="#DC2626" />
          </View>
          <Text style={[styles.statusValue, { color: '#DC2626' }]}>
            {bookingBreakdown.cancelled}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Service-Wise Statistics</Text>
      <View style={styles.serviceBox}>
        {serviceRows.length === 0 ? (
          <Text style={styles.emptyText}>No service statistics available.</Text>
        ) : (
          serviceRows.map((row, idx) => (
            <TouchableOpacity
              key={row.key}
              style={[
                styles.serviceRow,
                idx < serviceRows.length - 1 ? styles.serviceRowBorder : null,
              ]}
              onPress={() => onNavigateTab?.('SERVICES')}
              activeOpacity={0.75}
            >
              <View style={styles.serviceLeft}>
                {renderServiceIcon(row.key)}
                <Text style={styles.serviceName}>{row.label}</Text>
              </View>
              <Text style={styles.serviceCount}>{row.count}</Text>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 28 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '600' },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 8,
    marginBottom: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  card: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  metricBig: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  metricSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  statusCard: {
    width: '48%',
    borderRadius: 14,
    padding: 14,
  },
  statusTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusLabel: { fontSize: 13, fontWeight: '700' },
  statusValue: { fontSize: 22, fontWeight: '800', marginTop: 8 },
  serviceBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
  },
  serviceRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  serviceLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  serviceName: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  serviceCount: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  emptyText: { fontSize: 13, color: '#64748B', paddingVertical: 14 },
});