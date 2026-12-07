import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Activity, ShieldCheck } from 'lucide-react-native';
import { useAdmin } from '../../verifications/context/AdminContext';
import { COLORS } from '../../theme/colors';

export const AuthScreen: React.FC = () => {
  const { loginWithToken, loading } = useAdmin();
  const [userId, setUserId] = useState('ADMIN005');
  const [token, setToken] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLocalError(null);
    try {
      const cleanUserId = userId.trim() || 'ADMIN005';
      await loginWithToken(token, cleanUserId);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message ||
        (err as { message?: string })?.message ||
        'Sign in failed. Check backend connection and x-user-id.';
      setLocalError(message);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <View style={styles.logoBox}>
            <Activity size={28} color={COLORS.white} />
          </View>
          <Text style={styles.brandTitle}>UYIR ADMIN</Text>
          <Text style={styles.brandTag}>Healthcare Operations and Dispatch</Text>
          <View style={styles.scopeChip}>
            <ShieldCheck size={14} color="#5EEAD4" />
            <Text style={styles.scopeText}>Dev Access: x-user-id = {userId.trim() || 'ADMIN005'}</Text>
          </View>
        </View>

        <View style={styles.card}>
          {localError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{localError}</Text>
            </View>
          ) : null}

          <Text style={styles.heading}>Admin Sign In</Text>
          <Text style={styles.sub}>
            Signs in via x-user-id (and optional Bearer token) against /api/v1/admin/me.
          </Text>

          <Text style={styles.label}>X-USER-ID</Text>
          <TextInput
            style={styles.input}
            value={userId}
            onChangeText={setUserId}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="ADMIN005"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.label}>BEARER TOKEN (OPTIONAL)</Text>
          <TextInput
            style={styles.input}
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Optional Bearer token"
            placeholderTextColor={COLORS.textMuted}
          />

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Sign In</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1 },
  hero: {
    backgroundColor: COLORS.navy,
    paddingTop: 56,
    paddingBottom: 40,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  logoBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandTitle: { fontSize: 22, fontWeight: '800', color: COLORS.white, letterSpacing: 0.5 },
  brandTag: { fontSize: 13, color: '#CBD5E1', marginTop: 4 },
  scopeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 14,
  },
  scopeText: { fontSize: 11, fontWeight: '600', color: '#5EEAD4' },
  card: {
    backgroundColor: COLORS.white,
    marginHorizontal: 18,
    marginTop: -20,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  errorBox: {
    backgroundColor: COLORS.roseBg,
    borderColor: COLORS.rose,
    borderWidth: 1,
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
  },
  errorText: { fontSize: 12, color: COLORS.rose, fontWeight: '600' },
  heading: { fontSize: 20, fontWeight: '700', color: COLORS.navy },
  sub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4, marginBottom: 18, lineHeight: 18 },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 16,
    backgroundColor: COLORS.bg,
  },
  primaryBtn: {
    backgroundColor: COLORS.teal,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
});