import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Activity, ChevronDown, MapPin } from 'lucide-react-native';
import { useAdmin } from '../../verifications/context/AdminContext';
import { COLORS } from '../../theme/colors';

export const TopDistrictHeader: React.FC<{ title: string }> = ({ title }) => {
  const { admin, activeDistrict, setActiveDistrict } = useAdmin();
  const [pickerOpen, setPickerOpen] = useState(false);

  if (!admin) return null;

  const options = ['ALL', ...admin.assignedDistricts];

  return (
    <View style={styles.container}>
      <View style={styles.leftRow}>
        <View style={styles.logoBadge}>
          <Activity size={18} color={COLORS.white} />
        </View>
        <View>
          <Text style={styles.brandSub}>UYIR ADMIN</Text>
          <Text style={styles.screenTitle}>{title}</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.districtPill} onPress={() => setPickerOpen(true)}>
        <MapPin size={14} color={COLORS.teal} />
        <Text style={styles.districtText}>
          {activeDistrict === 'ALL' ? 'All Districts' : activeDistrict}
        </Text>
        <ChevronDown size={14} color={COLORS.navy} />
      </TouchableOpacity>

      <Modal visible={pickerOpen} transparent animationType="fade">
        <Pressable style={styles.backdrop} onPress={() => setPickerOpen(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalHeading}>Select District Scope</Text>
            {options.map((dist) => {
              const selected = activeDistrict === dist;
              return (
                <TouchableOpacity
                  key={dist}
                  style={[styles.optionRow, selected && styles.optionSelected]}
                  onPress={() => {
                    setActiveDistrict(dist);
                    setPickerOpen(false);
                  }}
                >
                  <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                    {dist === 'ALL' ? `All Assigned Districts (${admin.assignedDistricts.length})` : `${dist} District`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandSub: { fontSize: 10, fontWeight: '700', color: '#5EEAD4', letterSpacing: 1 },
  screenTitle: { fontSize: 16, fontWeight: '700', color: COLORS.white },
  districtPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  districtText: { fontSize: 12, fontWeight: '700', color: COLORS.navy },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 41, 66, 0.55)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { backgroundColor: COLORS.white, borderRadius: 16, padding: 18 },
  modalHeading: { fontSize: 15, fontWeight: '700', color: COLORS.navy, marginBottom: 12 },
  optionRow: { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 10, marginBottom: 4 },
  optionSelected: { backgroundColor: COLORS.tealBg },
  optionText: { fontSize: 14, color: COLORS.textPrimary, fontWeight: '500' },
  optionTextSelected: { color: COLORS.teal, fontWeight: '700' },
});