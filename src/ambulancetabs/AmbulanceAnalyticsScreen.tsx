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
import { Ambulance, MapPin, Radio } from 'lucide-react-native';
import { entitiesApi } from '../api/entitiesApi';
import { analyticsApi } from '../api/analyticsApi';
import { useAdmin } from '../verifications/context/AdminContext';

type AmbTab = 'summary' | 'fleet' | 'live';

function extractArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.ambulances)) return payload.ambulances;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

export function AmbulanceAnalyticsScreen() {
  const { activeDistrict } = useAdmin();

  const [activeTab, setActiveTab] = useState<AmbTab>('summary');
  const [summary, setSummary] = useState<Record<string, any> | null>(null);
  const [fleet, setFleet] = useState<any[]>([]);
  const [liveUnits, setLiveUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAmbulanceData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      const params =
        activeDistrict && activeDistrict !== 'ALL'
          ? { districtId: activeDistrict }
          : undefined;

      try {
        const [summaryRes, fleetRes, liveRes] = await Promise.all([
          analyticsApi.getAmbulance('summary', params).catch(() => null),
          entitiesApi.getAmbulances(params).catch(() => null),
          analyticsApi.getAmbulance('live', params).catch(() => null),
        ]);

        setSummary(summaryRes?.data?.data ?? summaryRes?.data ?? null);
        setFleet(extractArray(fleetRes?.data));
        setLiveUnits(extractArray(liveRes?.data));

        if (!summaryRes && !fleetRes && !liveRes) {
          setErrorMsg('Could not load ambulance analytics.');
        }
      } catch (err: any) {
        setErrorMsg(
          err?.response?.data?.message ||
            err?.message ||
            'Failed to load ambulance data',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeDistrict],
  );

  useEffect(() => {
    loadAmbulanceData(false);
  }, [loadAmbulanceData]);

  const summaryEntries = summary
    ? Object.entries(summary)
        .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
        .slice(0, 6)
    : [];

  const listData = activeTab === 'fleet' ? fleet : liveUnits;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Ambulance Operations</Text>
        <Text style={styles.subtitle}>District: {activeDistrict || 'ALL'}</Text>
      </View>

      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'summary' && styles.tabBtnActive]}
          onPress={() => setActiveTab('summary')}
        >
          <Text style={[styles.tabText, activeTab === 'summary' && styles.tabTextActive]}>
            Summary
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'fleet' && styles.tabBtnActive]}
          onPress={() => setActiveTab('fleet')}
        >
          <Text style={[styles.tabText, activeTab === 'fleet' && styles.tabTextActive]}>
            Fleet ({fleet.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'live' && styles.tabBtnActive]}
          onPress={() => setActiveTab('live')}
        >
          <Text style={[styles.tabText, activeTab === 'live' && styles.tabTextActive]}>
            Live ({liveUnits.length})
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
              onRefresh={() => loadAmbulanceData(true)}
            />
          }
        >
          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {activeTab === 'summary' ? (
            summaryEntries.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ambulance size={24} color="#94A3B8" />
                <Text style={styles.emptyText}>No ambulance summary metrics available.</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {summaryEntries.map(([key, val]) => (
                  <View key={key} style={styles.metricCard}>
                    <Text style={styles.metricVal}>{String(val)}</Text>
                    <Text style={styles.metricLabel}>
                      {key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
                    </Text>
                  </View>
                ))}
              </View>
            )
          ) : listData.length === 0 ? (
            <View style={styles.emptyCard}>
              <Radio size={24} color="#94A3B8" />
              <Text style={styles.emptyText}>
                No {activeTab === 'fleet' ? 'fleet ambulances' : 'live units'} found.
              </Text>
            </View>
          ) : (
            listData.map((unit: any, idx: number) => {
              const id = String(unit?.ambulanceId ?? unit?.id ?? unit?._id ?? `amb-${idx}`);
              const label = String(
                unit?.vehicleNumber ?? unit?.registrationNumber ?? unit?.name ?? `Unit #${idx + 1}`,
              );
              const status = String(unit?.status ?? unit?.availabilityStatus ?? 'ACTIVE');
              const loc = String(unit?.district ?? unit?.city ?? unit?.address ?? '');

              return (
                <View key={id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>{label}</Text>
                    <Text style={styles.badge}>{status}</Text>
                  </View>
                  <Text style={styles.cardMeta}>ID: {id}</Text>
                  {loc ? (
                    <View style={styles.locRow}>
                      <MapPin size={13} color="#64748B" />
                      <Text style={styles.cardMeta}>{loc}</Text>
                    </View>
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

export default AmbulanceAnalyticsScreen;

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
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: '#0F766E' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  tabTextActive: { color: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { paddingHorizontal: 16, paddingBottom: 28 },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '600' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  metricCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metricVal: { fontSize: 20, fontWeight: '800', color: '#0F766E' },
  metricLabel: { fontSize: 12, color: '#64748B', marginTop: 4 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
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
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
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