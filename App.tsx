import React, { useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Ambulance,
  Calendar,
  ChevronRight,
  FlaskConical,
  HeartHandshake,
  Hospital,
  LayoutDashboard,
  Layers,
  MoreHorizontal,
  ShieldCheck,
  Syringe,
} from 'lucide-react-native';
import { AdminProvider, useAdmin } from './src/verifications/context/AdminContext';
import { TopDistrictHeader } from './src/filter/components/TopDistrictHeader';
import { AuthScreen } from './src/sheet/screens/AuthScreen';
import { DashboardScreen } from './src/sheet/screens/DashboardScreen';
import { ServicesHubScreen } from './src/districtstats/serviceshubscreen';
import { BookingsScreen } from './src/sheet/screens/bookingScreen';
import { VerificationScreen } from './src/details/verificationscreen';
import { AmbulanceAnalyticsScreen } from './src/ambulancetabs/AmbulanceAnalyticsScreen';
import { HealthPartnersScreen } from './src/sheet/screens/HealthPartnersScreen';
import { ProsScreen } from './src/sheet/screens/ProsScreen';
import { HospitalsEcgScreen } from './src/sheet/screens/HospitalsEcgScreen';
import { LabScansScreen } from './src/sheet/screens/LabScansScreen';
import { MainTab } from './src/types/admin';

type MoreTool =
  | null
  | 'AMBULANCE'
  | 'HEALTH_PARTNERS'
  | 'PROS'
  | 'HOSPITALS_ECG'
  | 'LAB_SCANS';

const TAB_TITLES: Record<MainTab, string> = {
  DASHBOARD: 'Dashboard',
  SERVICES: 'Services Hub',
  BOOKINGS: 'Bookings',
  VERIFY: 'Verifications',
  MORE: 'More Operations',
};

function MoreScreen() {
  const [activeTool, setActiveTool] = useState<MoreTool>(null);

  if (activeTool === 'AMBULANCE') {
    return <AmbulanceAnalyticsScreen />;
  }
  if (activeTool === 'HEALTH_PARTNERS') {
    return <HealthPartnersScreen onBack={() => setActiveTool(null)} />;
  }
  if (activeTool === 'PROS') {
    return <ProsScreen onBack={() => setActiveTool(null)} />;
  }
  if (activeTool === 'HOSPITALS_ECG') {
    return <HospitalsEcgScreen onBack={() => setActiveTool(null)} />;
  }
  if (activeTool === 'LAB_SCANS') {
    return <LabScansScreen onBack={() => setActiveTool(null)} />;
  }

  const tools: Array<{
    key: Exclude<MoreTool, null>;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'LAB_SCANS',
      title: 'Labs, Scans & Collection Hubs',
      subtitle: 'Create hubs, assign pending agents & view labs',
      icon: <FlaskConical size={20} color="#0F766E" />,
    },
    {
      key: 'AMBULANCE',
      title: 'Ambulance Fleet & Live',
      subtitle: 'Summary, fleet status & live units',
      icon: <Ambulance size={20} color="#E11D48" />,
    },
    {
      key: 'HEALTH_PARTNERS',
      title: 'Health Partners',
      subtitle: 'Partners, top performers & block stats',
      icon: <HeartHandshake size={20} color="#D97706" />,
    },
    {
      key: 'PROS',
      title: 'PROs & Leaderboard',
      subtitle: 'Field PRO directory & rankings',
      icon: <Syringe size={20} color="#059669" />,
    },
    {
      key: 'HOSPITALS_ECG',
      title: 'Hospitals & ECG Providers',
      subtitle: 'Empaneled hospitals & ECG units',
      icon: <Hospital size={20} color="#4F46E5" />,
    },
  ];

  return (
    <ScrollView style={styles.moreContainer} contentContainerStyle={styles.moreContent}>
      <Text style={styles.moreTitle}>Operations & Analytics</Text>
      {tools.map((t) => (
        <TouchableOpacity
          key={t.key}
          style={styles.moreCard}
          onPress={() => setActiveTool(t.key)}
          activeOpacity={0.8}
        >
          <View style={styles.moreLeft}>
            {t.icon}
            <View style={{ flex: 1 }}>
              <Text style={styles.moreCardTitle}>{t.title}</Text>
              <Text style={styles.moreCardSub}>{t.subtitle}</Text>
            </View>
          </View>
          <ChevronRight size={18} color="#64748B" />
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

function AdminShell() {
  const { admin, loading } = useAdmin();
  const [activeTab, setActiveTab] = useState<MainTab>('DASHBOARD');

  if (loading && !admin) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#0F766E" />
      </SafeAreaView>
    );
  }

  if (!admin) {
    return <AuthScreen />;
  }

  const renderScreen = () => {
    switch (activeTab) {
      case 'SERVICES':
        return <ServicesHubScreen />;
      case 'BOOKINGS':
        return <BookingsScreen />;
      case 'VERIFY':
        return <VerificationScreen />;
      case 'MORE':
        return <MoreScreen />;
      case 'DASHBOARD':
      default:
        return <DashboardScreen onNavigateTab={(tab) => setActiveTab(tab)} />;
    }
  };

  const navItems: Array<{
    key: MainTab;
    label: string;
    icon: (active: boolean) => React.ReactNode;
  }> = [
    {
      key: 'DASHBOARD',
      label: 'Home',
      icon: (active) => (
        <LayoutDashboard size={18} color={active ? '#0F766E' : '#64748B'} />
      ),
    },
    {
      key: 'SERVICES',
      label: 'Services',
      icon: (active) => (
        <Layers size={18} color={active ? '#0F766E' : '#64748B'} />
      ),
    },
    {
      key: 'BOOKINGS',
      label: 'Bookings',
      icon: (active) => (
        <Calendar size={18} color={active ? '#0F766E' : '#64748B'} />
      ),
    },
    {
      key: 'VERIFY',
      label: 'Verify',
      icon: (active) => (
        <ShieldCheck size={18} color={active ? '#0F766E' : '#64748B'} />
      ),
    },
    {
      key: 'MORE',
      label: 'More',
      icon: (active) => (
        <MoreHorizontal size={18} color={active ? '#0F766E' : '#64748B'} />
      ),
    },
  ];

  return (
    <SafeAreaView style={styles.root}>
      <TopDistrictHeader title={TAB_TITLES[activeTab]} />
      <View style={styles.body}>{renderScreen()}</View>
      <View style={styles.bottomBar}>
        {navItems.map((item) => {
          const isActive = activeTab === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={styles.navItem}
              onPress={() => setActiveTab(item.key)}
              activeOpacity={0.75}
            >
              {item.icon(isActive)}
              <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <AdminProvider>
      <AdminShell />
    </AdminProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  body: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  navLabelActive: {
    color: '#0F766E',
    fontWeight: '700',
  },
  moreContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  moreContent: {
    padding: 16,
    gap: 12,
  },
  moreTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  moreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  moreLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 8,
  },
  moreCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  moreCardSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
});