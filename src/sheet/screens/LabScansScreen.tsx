import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronLeft, Plus, UserPlus, X } from 'lucide-react-native';
import { labScanApi } from '../../api/labScanApi';
import { dashboardApi } from '../../api/dashboardApi';

type TabKey = 'services' | 'labs' | 'scans' | 'collectors' | 'hubs';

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
  if (Array.isArray(payload?.collectionPoints)) return payload.collectionPoints;
  if (Array.isArray(payload?.agents)) return payload.agents;
  if (Array.isArray(payload?.data?.labs)) return payload.data.labs;
  if (Array.isArray(payload?.data?.scanCenters)) return payload.data.scanCenters;
  if (Array.isArray(payload?.data?.collectors)) return payload.data.collectors;
  if (Array.isArray(payload?.data?.collectionPoints)) return payload.data.collectionPoints;
  if (Array.isArray(payload?.data?.agents)) return payload.data.agents;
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
  const [collectionPoints, setCollectionPoints] = useState<any[]>([]);
  const [pendingAgents, setPendingAgents] = useState<any[]>([]);
  const [serviceStats, setServiceStats] = useState<ServiceStatItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Create Collection Point modal state
  const [createHubOpen, setCreateHubOpen] = useState(false);
  const [hubName, setHubName] = useState('');
  const [hubAddress, setHubAddress] = useState('');
  const [hubPhone, setHubPhone] = useState('');
  const [hubLat, setHubLat] = useState('');
  const [hubLng, setHubLng] = useState('');
  const [hubHours, setHubHours] = useState('');
  const [savingHub, setSavingHub] = useState(false);

  // Assign Agent modal state
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedHub, setSelectedHub] = useState<any | null>(null);
  const [manualUserId, setManualUserId] = useState('');
  const [assigning, setAssigning] = useState(false);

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

      const [labsRes, scansRes, collectorsRes, hubsRes, pendingRes, distStatsRes] =
        await Promise.all([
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
          (labScanApi as any).getCollectionPoints?.(queryParams).catch((err: any) => {
            errors.push(`Hubs: ${err?.response?.data?.message || err?.message || 'failed to fetch'}`);
            return null;
          }) ?? Promise.resolve(null),
          (labScanApi as any).getPendingCollectionPointAgents?.(queryParams).catch(() => null) ??
            Promise.resolve(null),
          dashboardApi.getDistrictStatistics(queryParams).catch(() => null),
        ]);

      setLabs(extractArray(labsRes?.data));
      setScanCenters(extractArray(scansRes?.data));
      setCollectors(extractArray(collectorsRes?.data));
      setCollectionPoints(extractArray(hubsRes?.data));
      setPendingAgents(extractArray(pendingRes?.data));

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

  const handleCreateHub = async () => {
    const name = hubName.trim();
    const address = hubAddress.trim();
    const latitude = Number(hubLat);
    const longitude = Number(hubLng);

    if (!name || !address) {
      Alert.alert('Missing details', 'Please enter hub name and address.');
      return;
    }
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      Alert.alert('Invalid coordinates', 'Enter valid numeric latitude and longitude.');
      return;
    }

    setSavingHub(true);
    try {
      await (labScanApi as any).createCollectionPoint({
        districtId,
        name,
        address,
        latitude,
        longitude,
        ...(hubPhone.trim() ? { phone: hubPhone.trim() } : {}),
        ...(hubHours.trim() ? { operatingHours: hubHours.trim() } : {}),
      });
      setCreateHubOpen(false);
      setHubName('');
      setHubAddress('');
      setHubPhone('');
      setHubLat('');
      setHubLng('');
      setHubHours('');
      Alert.alert('Success', 'Collection point created.');
      await loadData(true);
    } catch (err: any) {
      Alert.alert(
        'Create failed',
        err?.response?.data?.message || err?.message || 'Could not create collection point.',
      );
    } finally {
      setSavingHub(false);
    }
  };

  const openAssignModal = (hub: any) => {
    setSelectedHub(hub);
    setManualUserId('');
    setAssignOpen(true);
  };

  const handleAssignAgent = async (agent: {
    userId: string;
    name?: string;
    phone?: string;
    address?: string;
  }) => {
    if (!selectedHub?.collectionPointId || !agent.userId.trim()) return;

    setAssigning(true);
    try {
      await (labScanApi as any).assignCollectionPointAgent(selectedHub.collectionPointId, {
        userId: agent.userId.trim(),
        ...(agent.name ? { name: agent.name } : {}),
        ...(agent.phone ? { phone: agent.phone } : {}),
        ...(agent.address ? { address: agent.address } : {}),
      });
      setAssignOpen(false);
      setSelectedHub(null);
      setManualUserId('');
      Alert.alert('Assigned', 'Agent has been mapped to this collection point.');
      await loadData(true);
    } catch (err: any) {
      Alert.alert(
        'Assign failed',
        err?.response?.data?.message || err?.message || 'Could not assign agent.',
      );
    } finally {
      setAssigning(false);
    }
  };

  const currentItems =
    activeTab === 'labs'
      ? labs
      : activeTab === 'scans'
        ? scanCenters
        : activeTab === 'collectors'
          ? collectors
          : collectionPoints;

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
        {activeTab === 'hubs' ? (
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setCreateHubOpen(true)}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>New Hub</Text>
          </TouchableOpacity>
        ) : null}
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
            <Text style={styles.metricValue}>
              {activeTab === 'hubs' ? pendingAgents.length : inactiveCount}
            </Text>
            <Text style={styles.metricLabel}>
              {activeTab === 'hubs' ? 'Pending Agents' : 'Other / Inactive'}
            </Text>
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
          style={[styles.tabBtn, activeTab === 'hubs' && styles.tabBtnActive]}
          onPress={() => setActiveTab('hubs')}
        >
          <Text style={[styles.tabText, activeTab === 'hubs' && styles.tabTextActive]}>
            Hubs ({collectionPoints.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'services' && styles.tabBtnActive]}
          onPress={() => setActiveTab('services')}
        >
          <Text style={[styles.tabText, activeTab === 'services' && styles.tabTextActive]}>
            Services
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
                No{' '}
                {activeTab === 'labs'
                  ? 'labs'
                  : activeTab === 'scans'
                    ? 'scan centers'
                    : activeTab === 'collectors'
                      ? 'collectors'
                      : 'collection points'}{' '}
                found for {districtId}.
              </Text>
            </View>
          ) : (
            currentItems.map((item: any, index: number) => {
              const id =
                item?.collectionPointId ||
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
                  {activeTab === 'hubs' ? (
                    <TouchableOpacity
                      style={styles.assignBtn}
                      onPress={() => openAssignModal(item)}
                    >
                      <UserPlus size={14} color="#0F766E" />
                      <Text style={styles.assignBtnText}>Assign Agent</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Create Collection Point Modal */}
      <Modal
        visible={createHubOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateHubOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Collection Point</Text>
              <TouchableOpacity onPress={() => setCreateHubOpen(false)}>
                <X size={20} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              <TextInput
                style={styles.input}
                placeholder="Hub Name *"
                placeholderTextColor="#94A3B8"
                value={hubName}
                onChangeText={setHubName}
              />
              <TextInput
                style={styles.input}
                placeholder="Address *"
                placeholderTextColor="#94A3B8"
                value={hubAddress}
                onChangeText={setHubAddress}
              />
              <TextInput
                style={styles.input}
                placeholder="Phone (optional)"
                placeholderTextColor="#94A3B8"
                value={hubPhone}
                onChangeText={setHubPhone}
                keyboardType="phone-pad"
              />
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Latitude *"
                  placeholderTextColor="#94A3B8"
                  value={hubLat}
                  onChangeText={setHubLat}
                  keyboardType="numeric"
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Longitude *"
                  placeholderTextColor="#94A3B8"
                  value={hubLng}
                  onChangeText={setHubLng}
                  keyboardType="numeric"
                />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Operating Hours (optional)"
                placeholderTextColor="#94A3B8"
                value={hubHours}
                onChangeText={setHubHours}
              />
            </ScrollView>
            <TouchableOpacity
              style={[styles.primaryModalBtn, savingHub && { opacity: 0.6 }]}
              disabled={savingHub}
              onPress={handleCreateHub}
            >
              {savingHub ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryModalBtnText}>Create Hub</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Assign Agent Modal */}
      <Modal
        visible={assignOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAssignOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Assign Agent · {selectedHub?.name || 'Hub'}
              </Text>
              <TouchableOpacity onPress={() => setAssignOpen(false)}>
                <X size={20} color="#475569" />
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionLabel}>Pending Agents ({pendingAgents.length})</Text>
            <ScrollView style={{ maxHeight: 220, marginBottom: 12 }}>
              {pendingAgents.length === 0 ? (
                <Text style={styles.emptyText}>No pending agents right now.</Text>
              ) : (
                pendingAgents.map((agent: any, idx: number) => (
                  <View key={agent.userId || idx} style={styles.agentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.agentName}>{agent.name || agent.userId}</Text>
                      <Text style={styles.cardMeta}>
                        {agent.userId}
                        {agent.phone ? ` · ${agent.phone}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.assignSmallBtn}
                      disabled={assigning}
                      onPress={() =>
                        handleAssignAgent({
                          userId: agent.userId,
                          name: agent.name,
                          phone: agent.phone,
                          address: agent.address,
                        })
                      }
                    >
                      <Text style={styles.assignSmallBtnText}>Assign</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>

            <Text style={styles.sectionLabel}>Or assign by User ID</Text>
            <View style={styles.rowGap}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                placeholder="Agent User ID"
                placeholderTextColor="#94A3B8"
                value={manualUserId}
                onChangeText={setManualUserId}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={[
                  styles.assignSmallBtn,
                  (!manualUserId.trim() || assigning) && { opacity: 0.5 },
                ]}
                disabled={!manualUserId.trim() || assigning}
                onPress={() => handleAssignAgent({ userId: manualUserId })}
              >
                <Text style={styles.assignSmallBtnText}>Map</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0F766E',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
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
  tabsRow: { flexDirection: 'row', gap: 5, paddingHorizontal: 12, marginBottom: 8 },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: '#0F766E' },
  tabText: { fontSize: 10, fontWeight: '600', color: '#334155' },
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
  assignBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  assignBtnText: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', flex: 1, marginRight: 8 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 10,
  },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  primaryModalBtn: {
    backgroundColor: '#0F766E',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryModalBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#334155', marginBottom: 8 },
  agentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
  },
  agentName: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  assignSmallBtn: {
    backgroundColor: '#0F766E',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  assignSmallBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});