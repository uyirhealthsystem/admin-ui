import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar, Home, Search } from 'lucide-react-native';
import { labScanApi } from '../../api/labScanApi';
import { useAdmin } from '../../verifications/context/AdminContext';

type BookingTab = 'appointments' | 'homeCollections';

function extractArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.appointments)) return payload.appointments;
  if (Array.isArray(payload?.homeCollections)) return payload.homeCollections;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

export function BookingsScreen() {
  const { activeDistrict } = useAdmin();

  const [activeTab, setActiveTab] = useState<BookingTab>('appointments');
  const [appointments, setAppointments] = useState<any[]>([]);
  const [homeCollections, setHomeCollections] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBookings = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      const params =
        activeDistrict && activeDistrict !== 'ALL'
          ? { districtId: activeDistrict }
          : undefined;

      try {
        const [apptRes, hcRes] = await Promise.all([
          labScanApi.getAppointments(params).catch(() => null),
          labScanApi.getHomeCollections(params).catch(() => null),
        ]);

        setAppointments(extractArray(apptRes?.data));
        setHomeCollections(extractArray(hcRes?.data));

        if (!apptRes && !hcRes) {
          setErrorMsg('Could not load appointments or home collections.');
        }
      } catch (err: any) {
        setErrorMsg(
          err?.response?.data?.message ||
            err?.message ||
            'Failed to load bookings',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeDistrict],
  );

  useEffect(() => {
    loadBookings(false);
  }, [loadBookings]);

  const currentList = useMemo(() => {
    const base = activeTab === 'appointments' ? appointments : homeCollections;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;

    return base.filter((item) => {
      const hay = [
        item?.id,
        item?._id,
        item?.appointmentId,
        item?.homeCollectionId,
        item?.bookingCode,
        item?.patientName,
        item?.userName,
        item?.collectorName,
        item?.labName,
        item?.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [activeTab, appointments, homeCollections, searchQuery]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Bookings & Home Collections</Text>
        <Text style={styles.subtitle}>District: {activeDistrict || 'ALL'}</Text>
      </View>

      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[
            styles.tabBtn,
            activeTab === 'appointments' && styles.tabBtnActive,
          ]}
          onPress={() => setActiveTab('appointments')}
        >
          <Calendar
            size={15}
            color={activeTab === 'appointments' ? '#FFFFFF' : '#334155'}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'appointments' && styles.tabTextActive,
            ]}
          >
            Appointments ({appointments.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabBtn,
            activeTab === 'homeCollections' && styles.tabBtnActive,
          ]}
          onPress={() => setActiveTab('homeCollections')}
        >
          <Home
            size={15}
            color={activeTab === 'homeCollections' ? '#FFFFFF' : '#334155'}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'homeCollections' && styles.tabTextActive,
            ]}
          >
            Home Collections ({homeCollections.length})
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchBox}>
        <Search size={16} color="#64748B" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by booking ID, patient, lab, or status..."
          placeholderTextColor="#94A3B8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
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
              onRefresh={() => loadBookings(true)}
            />
          }
        >
          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {currentList.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No {activeTab === 'appointments' ? 'appointments' : 'home collections'} found.
              </Text>
            </View>
          ) : (
            currentList.map((item: any, idx: number) => {
              const id = String(
                item?.appointmentId ??
                  item?.homeCollectionId ??
                  item?.id ??
                  item?._id ??
                  `booking-${idx}`,
              );
              const title = String(
                item?.patientName ??
                  item?.userName ??
                  item?.customerName ??
                  item?.bookingCode ??
                  `Booking #${idx + 1}`,
              );
              const status = String(
                item?.status ?? item?.bookingStatus ?? item?.collectionStatus ?? 'PENDING',
              );
              const providerOrCollector =
                item?.collectorName ??
                item?.labName ??
                item?.scanCenterName ??
                item?.centerName ??
                null;
              const scheduledAt =
                item?.scheduledDate ??
                item?.appointmentDate ??
                item?.slotDate ??
                item?.createdAt ??
                null;

              return (
                <View key={id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>{title}</Text>
                    <Text style={styles.badge}>{status}</Text>
                  </View>
                  <Text style={styles.cardMeta}>ID: {id}</Text>
                  {providerOrCollector ? (
                    <Text style={styles.cardMeta}>
                      Assigned: {String(providerOrCollector)}
                    </Text>
                  ) : null}
                  {scheduledAt ? (
                    <Text style={styles.cardMeta}>
                      Schedule: {String(scheduledAt)}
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

export default BookingsScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 2 },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  tabBtnActive: { backgroundColor: '#0F766E' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  tabTextActive: { color: '#FFFFFF' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A' },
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
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', flex: 1, marginRight: 8 },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F766E',
    backgroundColor: '#F0FDFA',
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
  },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center' },
});