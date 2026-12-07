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
import { Award, ChevronLeft, HeartHandshake, MapPin } from 'lucide-react-native';
import { entitiesApi } from '../../api/entitiesApi';
import { analyticsApi } from '../../api/analyticsApi';
import { useAdmin } from '../../verifications/context/AdminContext';

type HpTab = 'partners' | 'top' | 'blocks';

interface HealthPartnersScreenProps {
  onBack?: () => void;
}

function extractArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.healthPartners)) return payload.healthPartners;
  if (Array.isArray(payload?.topHealthPartners)) return payload.topHealthPartners;
  if (Array.isArray(payload?.blocks)) return payload.blocks;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

export function HealthPartnersScreen({ onBack }: HealthPartnersScreenProps) {
  const { activeDistrict } = useAdmin();

  const [activeTab, setActiveTab] = useState<HpTab>('partners');
  const [overview, setOverview] = useState<Record<string, any> | null>(null);
  const [partners, setPartners] = useState<any[]>([]);
  const [topPartners, setTopPartners] = useState<any[]>([]);
  const [blocks, setBlocks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      const resolvedDistrict =
        activeDistrict && activeDistrict !== 'ALL' ? activeDistrict : 'Chennai';
      const params =
        activeDistrict && activeDistrict !== 'ALL'
          ? { districtId: activeDistrict }
          : undefined;

      try {
        const [overviewRes, listRes, topRes, blocksRes] = await Promise.all([
          analyticsApi.getHealthPartner('overview', params).catch(() => null),
          entitiesApi.getHealthPartners(params).catch(() => null),
          analyticsApi
            .getHealthPartner('top-health-partners', params)
            .catch(() => null),
          analyticsApi
            .getHealthPartnerBlocks(resolvedDistrict, params)
            .catch(() => null),
        ]);

        setOverview(overviewRes?.data?.data ?? overviewRes?.data ?? null);
        setPartners(extractArray(listRes?.data));
        setTopPartners(extractArray(topRes?.data));
        setBlocks(extractArray(blocksRes?.data));

        if (!overviewRes && !listRes && !topRes && !blocksRes) {
          setErrorMsg('Could not load Health Partner analytics.');
        }
      } catch (err: any) {
        setErrorMsg(
          err?.response?.data?.message ||
            err?.message ||
            'Failed to load health partners',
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

  const summaryItems = overview
    ? Object.entries(overview)
        .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
        .slice(0, 4)
    : [];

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
          <Text style={styles.title}>Health Partners</Text>
          <Text style={styles.subtitle}>District: {activeDistrict || 'ALL'}</Text>
        </View>
      </View>

      {summaryItems.length > 0 ? (
        <View style={styles.kpiRow}>
          {summaryItems.map(([k, v]) => (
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
          style={[styles.tabBtn, activeTab === 'partners' && styles.tabBtnActive]}
          onPress={() => setActiveTab('partners')}
        >
          <Text
            style={[styles.tabText, activeTab === 'partners' && styles.tabTextActive]}
          >
            All ({partners.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'top' && styles.tabBtnActive]}
          onPress={() => setActiveTab('top')}
        >
          <Text style={[styles.tabText, activeTab === 'top' && styles.tabTextActive]}>
            Top ({topPartners.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'blocks' && styles.tabBtnActive]}
          onPress={() => setActiveTab('blocks')}
        >
          <Text
            style={[styles.tabText, activeTab === 'blocks' && styles.tabTextActive]}
          >
            Blocks ({blocks.length})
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

          {activeTab === 'blocks' ? (
            blocks.length === 0 ? (
              <View style={styles.emptyCard}>
                <MapPin size={22} color="#94A3B8" />
                <Text style={styles.emptyText}>No block-level data available.</Text>
              </View>
            ) : (
              blocks.map((blk: any, idx: number) => {
                const name = String(
                  blk?.blockName ?? blk?.block ?? blk?.name ?? `Block #${idx + 1}`,
                );
                const count =
                  blk?.count ?? blk?.totalPartners ?? blk?.activePartners ?? 0;
                return (
                  <View key={`${name}-${idx}`} style={styles.card}>
                    <View style={styles.cardTop}>
                      <Text style={styles.cardTitle}>{name}</Text>
                      <Text style={styles.badge}>Partners: {String(count)}</Text>
                    </View>
                    {blk?.district ? (
                      <Text style={styles.cardMeta}>District: {String(blk.district)}</Text>
                    ) : null}
                  </View>
                );
              })
            )
          ) : (activeTab === 'top' ? topPartners : partners).length === 0 ? (
            <View style={styles.emptyCard}>
              <HeartHandshake size={22} color="#94A3B8" />
              <Text style={styles.emptyText}>No health partners found.</Text>
            </View>
          ) : (
            (activeTab === 'top' ? topPartners : partners).map(
              (hp: any, idx: number) => {
                const id = String(hp?.partnerId ?? hp?.id ?? hp?._id ?? `hp-${idx}`);
                const name = String(
                  hp?.name ?? hp?.fullName ?? hp?.partnerName ?? `Partner #${idx + 1}`,
                );
                const status = String(hp?.status ?? 'ACTIVE');
                const block = hp?.block ?? hp?.blockName ?? hp?.area ?? '';
                const score = hp?.referrals ?? hp?.onboardings ?? hp?.count ?? null;

                return (
                  <View key={id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.cardTitle}>
                          {activeTab === 'top' ? `#${idx + 1} · ` : ''}
                          {name}
                        </Text>
                      </View>
                      <Text style={styles.badge}>
                        {score !== null ? `Score: ${score}` : status}
                      </Text>
                    </View>
                    <Text style={styles.cardMeta}>ID: {id}</Text>
                    {block ? (
                      <Text style={styles.cardMeta}>Block: {String(block)}</Text>
                    ) : null}
                    {hp?.phone || hp?.mobile ? (
                      <Text style={styles.cardMeta}>
                        Phone: {String(hp.phone ?? hp.mobile)}
                      </Text>
                    ) : null}
                  </View>
                );
              },
            )
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export default HealthPartnersScreen;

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
  kpiVal: { fontSize: 18, fontWeight: '800', color: '#D97706' },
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
    color: '#D97706',
    backgroundColor: '#FFFBEB',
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