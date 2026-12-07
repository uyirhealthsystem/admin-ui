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
import { ChevronLeft, Syringe, Trophy } from 'lucide-react-native';
import { entitiesApi } from '../../api/entitiesApi';
import { analyticsApi } from '../../api/analyticsApi';
import { useAdmin } from '../../verifications/context/AdminContext';

type ProTab = 'list' | 'leaderboard';

interface ProsScreenProps {
  onBack?: () => void;
}

function extractArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.pros)) return payload.pros;
  if (Array.isArray(payload?.leaderboard)) return payload.leaderboard;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

export function ProsScreen({ onBack }: ProsScreenProps) {
  const { activeDistrict } = useAdmin();

  const [activeTab, setActiveTab] = useState<ProTab>('list');
  const [pros, setPros] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<Record<string, any> | null>(null);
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
        const [prosRes, lbRes, metricsRes, overviewRes] = await Promise.all([
          entitiesApi.getPros(params).catch(() => null),
          entitiesApi.getProsLeaderboard(params).catch(() => null),
          entitiesApi.getProMetrics(params).catch(() => null),
          analyticsApi.getPro('overview', params).catch(() => null),
        ]);

        setPros(extractArray(prosRes?.data));
        setLeaderboard(extractArray(lbRes?.data));
        setMetrics({
          ...(overviewRes?.data?.data ?? overviewRes?.data ?? {}),
          ...(metricsRes?.data?.data ?? metricsRes?.data ?? {}),
        });

        if (!prosRes && !lbRes && !metricsRes) {
          setErrorMsg('Could not load PRO records or leaderboard.');
        }
      } catch (err: any) {
        setErrorMsg(
          err?.response?.data?.message || err?.message || 'Failed to load PROs',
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

  const kpiList = metrics
    ? Object.entries(metrics)
        .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
        .slice(0, 4)
    : [];

  const currentItems = activeTab === 'list' ? pros : leaderboard;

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
          <Text style={styles.title}>PRO Operations</Text>
          <Text style={styles.subtitle}>District: {activeDistrict || 'ALL'}</Text>
        </View>
      </View>

      {kpiList.length > 0 ? (
        <View style={styles.kpiRow}>
          {kpiList.map(([k, v]) => (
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
          style={[styles.tabBtn, activeTab === 'list' && styles.tabBtnActive]}
          onPress={() => setActiveTab('list')}
        >
          <Text style={[styles.tabText, activeTab === 'list' && styles.tabTextActive]}>
            All PROs ({pros.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabBtn,
            activeTab === 'leaderboard' && styles.tabBtnActive,
          ]}
          onPress={() => setActiveTab('leaderboard')}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'leaderboard' && styles.tabTextActive,
            ]}
          >
            Leaderboard ({leaderboard.length})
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

          {currentItems.length === 0 ? (
            <View style={styles.emptyCard}>
              {activeTab === 'leaderboard' ? (
                <Trophy size={22} color="#94A3B8" />
              ) : (
                <Syringe size={22} color="#94A3B8" />
              )}
              <Text style={styles.emptyText}>
                No {activeTab === 'leaderboard' ? 'leaderboard entries' : 'PROs'} found.
              </Text>
            </View>
          ) : (
            currentItems.map((pro: any, idx: number) => {
              const id = String(pro?.proId ?? pro?.id ?? pro?._id ?? `pro-${idx}`);
              const name = String(
                pro?.name ?? pro?.fullName ?? pro?.proName ?? `PRO #${idx + 1}`,
              );
              const score =
                pro?.points ?? pro?.score ?? pro?.onboardings ?? pro?.totalVisits ?? null;
              const status = String(pro?.status ?? 'ACTIVE');

              return (
                <View key={id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>
                      {activeTab === 'leaderboard' ? `#${idx + 1} · ` : ''}
                      {name}
                    </Text>
                    <Text style={styles.badge}>
                      {score !== null ? `${score} pts` : status}
                    </Text>
                  </View>
                  <Text style={styles.cardMeta}>ID: {id}</Text>
                  {pro?.phone || pro?.mobile ? (
                    <Text style={styles.cardMeta}>
                      Phone: {String(pro.phone ?? pro.mobile)}
                    </Text>
                  ) : null}
                  {pro?.district || pro?.area ? (
                    <Text style={styles.cardMeta}>
                      Area: {String(pro.area ?? pro.district)}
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

export default ProsScreen;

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
  kpiVal: { fontSize: 18, fontWeight: '800', color: '#059669' },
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
    color: '#059669',
    backgroundColor: '#ECFDF5',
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