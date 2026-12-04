import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { UserRole } from '../types/auth';

interface LoginScreenProps {
  onLogin: (email: string, password: string, role: UserRole) => Promise<void>;
  onOpenRegister: () => void;
}

export default function LoginScreen({
  onLogin,
  onOpenRegister,
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('penitip');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Data belum lengkap', 'Masukkan email dan password.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onLogin(email, password, role);
    } catch (error) {
      Alert.alert(
        'Login gagal',
        error instanceof Error ? error.message : 'Terjadi kesalahan.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Image
          source={require('../../assets/logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.brand}>JasTipGo</Text>
        <Text style={styles.subtitle}>Titip barang dari mana saja.</Text>

        <View style={styles.formCard}>
          <Text style={styles.heading}>Selamat datang!</Text>
          <Text style={styles.description}>
            Masuk untuk mulai menggunakan JasTipGo.
          </Text>

          <Text style={styles.label}>Masuk sebagai</Text>
          <View style={styles.roleRow}>
            <RoleOption
              label="Penitip"
              selected={role === 'penitip'}
              onPress={() => setRole('penitip')}
            />
            <RoleOption
              label="Jastiper"
              selected={role === 'jastiper'}
              onPress={() => setRole('jastiper')}
            />
          </View>

          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            style={styles.input}
            placeholder="nama@email.com"
            placeholderTextColor="#9A9A9A"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            style={styles.input}
            placeholder="Masukkan password"
            placeholderTextColor="#9A9A9A"
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleLogin}
          />

          <Pressable
            onPress={handleLogin}
            disabled={isSubmitting}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.buttonPressed,
              isSubmitting && styles.buttonDisabled,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#26345A" />
            ) : (
              <Text style={styles.primaryButtonText}>Masuk</Text>
            )}
          </Pressable>

          <View style={styles.registerRow}>
            <Text style={styles.mutedText}>Belum punya akun? </Text>
            <Pressable onPress={onOpenRegister}>
              <Text style={styles.linkText}>Daftar sekarang</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function RoleOption({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.roleOption, selected && styles.roleOptionSelected]}
    >
      <Text style={[styles.roleText, selected && styles.roleTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 36,
  },
  brandMark: {
    alignSelf: 'center',
    width: 58,
    height: 58,
    borderRadius: 19,
    backgroundColor: '#99ACFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandMarkText: { color: '#26345A', fontSize: 30, fontWeight: '800' },
  brand: {
    color: '#5268B5',
    fontSize: 29,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  logo: {
    width: 130,
    height: 100,
    alignSelf: 'center',
    marginBottom: 12,
  },
  subtitle: {
    color: '#77736D',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 5,
    marginBottom: 26,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    shadowColor: '#9AA9E9',
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  heading: { color: '#252824', fontSize: 22, fontWeight: '800' },
  description: { color: '#85817B', fontSize: 13, marginTop: 6, marginBottom: 23 },
  label: {
    color: '#343A35',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 13,
  },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleOption: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E4E2DD',
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  roleOptionSelected: { backgroundColor: '#EEF1FF', borderColor: '#99ACFF' },
  roleText: { color: '#77736D', fontSize: 13, fontWeight: '600' },
  roleTextSelected: { color: '#5268B5', fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderColor: '#E5E3DE',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: '#252824',
    fontSize: 14,
    backgroundColor: '#FEFEFD',
  },
  primaryButton: {
    marginTop: 25,
    minHeight: 49,
    borderRadius: 13,
    backgroundColor: '#99ACFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: { color: '#26345A', fontSize: 15, fontWeight: '800' },
  buttonPressed: { opacity: 0.86 },
  buttonDisabled: { opacity: 0.65 },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  mutedText: { color: '#85817B', fontSize: 13 },
  linkText: { color: '#5268B5', fontSize: 13, fontWeight: '800' },
  footer: { textAlign: 'center', color: '#A09B93', fontSize: 11, marginTop: 25 },
});
