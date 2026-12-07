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
import { CheckCircle2, Clock, Search, ShieldCheck } from 'lucide-react-native';
import { entitiesApi } from '../api/entitiesApi';
import { labScanApi } from '../api/labScanApi';
import { useAdmin } from '../verifications/context/AdminContext';

type StatusFilter = 'ALL' | 'PENDING' | 'VERIFIED';

interface VerificationRecord {
  id: string;
  name: string;
  category: string;
  status: string;
  normalizedStatus: 'PENDING' | 'VERIFIED' | 'OTHER';
  contact: string;
  location: string;
}

function extractArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.records)) return payload.records;
  if (Array.isArray(payload?.labs)) return payload.labs;
  if (Array.isArray(payload?.scanCenters)) return payload.scanCenters;
  if (Array.isArray(payload?.pros)) return payload.pros;
  if (Array.isArray(payload?.hospitals)) return payload.hospitals;
  if (Array.isArray(payload?.healthPartners)) return payload.healthPartners;
  if (Array.isArray(payload?.ecgProviders)) return payload.ecgProviders;
  return [];
}

function normalizeStatus(raw: any): 'PENDING' | 'VERIFIED' | 'OTHER' {
  const s = String(raw || '').toUpperCase();
  if (s.includes('PEND') || s.includes('REVIEW') || s.includes('SUBMIT')) {
    return 'PENDING';
  }
  if (
    s.includes('VERIF') ||
    s.includes('APPROV') ||
    s === 'ACTIVE' ||
    raw === true
  ) {
    return 'VERIFIED';
  }
  return 'OTHER';
}

function mapRecords(items: any[], category: string): VerificationRecord[] {
  return items.map((item, idx) => {
    const rawStatus =
      item?.verificationStatus ??
      item?.status ??
      item?.approvalStatus ??
      (item?.isVerified === true
        ? 'VERIFIED'
        : item?.isActive === true
          ? 'ACTIVE'
          : 'PENDING');

    return {
      id: String(
        item?.id ??
          item?._id ??
          item?.proId ??
          item?.labId ??
          item?.scanCenterId ??
          item?.hospitalId ??
          item?.partnerId ??
          `${category}-${idx}`,
      ),
      name: String(
        item?.name ??
          item?.fullName ??
          item?.labName ??
          item?.scanCenterName ??
          item?.hospitalName ??
          item?.partnerName ??
          item?.centerName ??
          `${category} #${idx + 1}`,
      ),
      category,
      status: String(rawStatus),
      normalizedStatus: normalizeStatus(rawStatus),
      contact: String(
        item?.phone ??
          item?.mobile ??
          item?.contactNumber ??
          item?.email ??
          'No contact info',
      ),
      location: String(
        item?.address ??
          item?.fullAddress ??
          item?.city ??
          item?.district ??
          'District scoped',
      ),
    };
  });
}

export function VerificationScreen() {
  const { activeDistrict } = useAdmin();

  const [records, setRecords] = useState<VerificationRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadVerifications = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      const params =
        activeDistrict && activeDistrict !== 'ALL'
          ? { districtId: activeDistrict }
          : undefined;

      try {
        const [prosRes, labsRes, scansRes, ecgRes, hpRes, hospRes] =
          await Promise.all([
            entitiesApi.getPros(params).catch(() => null),
            labScanApi.getLabs(params).catch(() => null),
            labScanApi.getScanCenters(params).catch(() => null),
            entitiesApi.getEcgProviders(params).catch(() => null),
            entitiesApi.getHealthPartners(params).catch(() => null),
            entitiesApi.getHospitals(params).catch(() => null),
          ]);

        const combined: VerificationRecord[] = [
          ...mapRecords(extractArray(prosRes?.data), 'PRO'),
          ...mapRecords(extractArray(labsRes?.data), 'Diagnostic Lab'),
          ...mapRecords(extractArray(scansRes?.data), 'Scan Center'),
          ...mapRecords(extractArray(ecgRes?.data), 'ECG Provider'),
          ...mapRecords(extractArray(hpRes?.data), 'Health Partner'),
          ...mapRecords(extractArray(hospRes?.data), 'Hospital'),
        ];

        setRecords(combined);

        if (
          !prosRes &&
          !labsRes &&
          !scansRes &&
          !ecgRes &&
          !hpRes &&
          !hospRes
        ) {
          setErrorMsg('Unable to load provider verification records.');
        }
      } catch (err: any) {
        setErrorMsg(
          err?.response?.data?.message ||
            err?.message ||
            'Failed to load verifications',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeDistrict],
  );

  useEffect(() => {
    loadVerifications(false);
  }, [loadVerifications]);

  const counts = useMemo(() => {
    const pending = records.filter((r) => r.normalizedStatus === 'PENDING').length;
    const verified = records.filter((r) => r.normalizedStatus === 'VERIFIED').length;
    return { total: records.length, pending, verified };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      const matchesStatus =
        statusFilter === 'ALL' || rec.normalizedStatus === statusFilter;
      const matchesQuery =
        !q ||
        rec.name.toLowerCase().includes(q) ||
        rec.category.toLowerCase().includes(q) ||
        rec.id.toLowerCase().includes(q) ||
        rec.location.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [records, statusFilter, searchQuery]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Provider Verification</Text>
        <Text style={styles.subtitle}>
          District: {activeDistrict || 'ALL'} · Total: {counts.total}
        </Text>
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryPill}>
          <Clock size={15} color="#D97706" />
          <Text style={styles.summaryText}>Pending: {counts.pending}</Text>
        </View>
        <View style={styles.summaryPill}>
          <CheckCircle2 size={15} color="#059669" />
          <Text style={styles.summaryText}>Verified: {counts.verified}</Text>
        </View>
      </View>

      <View style={styles.searchBox}>
        <Search size={16} color="#64748B" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search name, category, ID, or area..."
          placeholderTextColor="#94A3B8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.filterRow}>
        {(['ALL', 'PENDING', 'VERIFIED'] as StatusFilter[]).map((st) => (
          <TouchableOpacity
            key={st}
            style={[
              styles.filterBtn,
              statusFilter === st && styles.filterBtnActive,
            ]}
            onPress={() => setStatusFilter(st)}
          >
            <Text
              style={[
                styles.filterText,
                statusFilter === st && styles.filterTextActive,
              ]}
            >
              {st}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0F766E" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadVerifications(true)}
            />
          }
        >
          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {filteredRecords.length === 0 ? (
            <View style={styles.emptyCard}>
              <ShieldCheck size={24} color="#94A3B8" />
              <Text style={styles.emptyText}>
                No verification records match this filter.
              </Text>
            </View>
          ) : (
            filteredRecords.map((item) => {
              const badgeBg =
                item.normalizedStatus === 'VERIFIED'
                  ? '#ECFDF5'
                  : item.normalizedStatus === 'PENDING'
                    ? '#FFFBEB'
                    : '#F1F5F9';
              const badgeColor =
                item.normalizedStatus === 'VERIFIED'
                  ? '#059669'
                  : item.normalizedStatus === 'PENDING'
                    ? '#D97706'
                    : '#475569';

              return (
                <View key={`${item.category}-${item.id}`} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.cardName}>{item.name}</Text>
                      <Text style={styles.cardCategory}>{item.category}</Text>
                    </View>
                    <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                      <Text style={[styles.badgeText, { color: badgeColor }]}>
                        {item.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.cardMeta}>ID: {item.id}</Text>
                  <Text style={styles.cardMeta}>Contact: {item.contact}</Text>
                  <Text style={styles.cardMeta}>Location: {item.location}</Text>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export default VerificationScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 2 },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginVertical: 8,
  },
  summaryPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 9,
  },
  summaryText: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A' },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginVertical: 10,
  },
  filterBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  filterBtnActive: { backgroundColor: '#0F766E' },
  filterText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  filterTextActive: { color: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  listContent: { paddingHorizontal: 16, paddingBottom: 28, gap: 10 },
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
    alignItems: 'flex-start',
  },
  cardName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardCategory: { fontSize: 12, fontWeight: '600', color: '#0F766E', marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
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