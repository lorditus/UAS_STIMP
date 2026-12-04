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

interface RegisterScreenProps {
  onRegister: (
    name: string,
    email: string,
    password: string,
    phone: string,
    role: UserRole,
  ) => Promise<void>;
  onOpenLogin: () => void;
}

export default function RegisterScreen({
  onRegister,
  onOpenLogin,
}: RegisterScreenProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>('penitip');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert('Data belum lengkap', 'Nama, email, dan password wajib diisi.');
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      Alert.alert('Email tidak valid', 'Masukkan alamat email yang benar.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Password terlalu pendek', 'Gunakan minimal 6 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Password tidak sama', 'Periksa kembali konfirmasi password.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onRegister(name, email, password, phone, role);
    } catch (error) {
      Alert.alert(
        'Registrasi gagal',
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
        <View style={styles.header}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.brand}>Buat Akun</Text>
          <Text style={styles.subtitle}>Gabung dan mulai perjalanan jastipmu.</Text>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.label}>Nama lengkap</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            style={styles.input}
            placeholder="Nama lengkap"
            placeholderTextColor="#9A9A9A"
            autoCapitalize="words"
          />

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

          <Text style={styles.label}>Nomor telepon</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            style={styles.input}
            placeholder="08xxxxxxxxxx"
            placeholderTextColor="#9A9A9A"
            keyboardType="phone-pad"
          />

          <Text style={styles.label}>Daftar sebagai</Text>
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
          <Text style={styles.helperText}>
            Peran dapat diganti setelah masuk, selama akun memiliki peran tersebut.
          </Text>

          <Text style={styles.label}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            style={styles.input}
            placeholder="Minimal 6 karakter"
            placeholderTextColor="#9A9A9A"
            secureTextEntry
          />

          <Text style={styles.label}>Konfirmasi password</Text>
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            style={styles.input}
            placeholder="Ulangi password"
            placeholderTextColor="#9A9A9A"
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleRegister}
          />

          <Pressable
            onPress={handleRegister}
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
              <Text style={styles.primaryButtonText}>Daftar</Text>
            )}
          </Pressable>

          <View style={styles.loginRow}>
            <Text style={styles.mutedText}>Sudah punya akun? </Text>
            <Pressable onPress={onOpenLogin}>
              <Text style={styles.linkText}>Masuk</Text>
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
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 32 },
  header: { alignItems: 'center', marginBottom: 22 },
  brandMark: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: '#99ACFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandMarkText: { color: '#26345A', fontSize: 27, fontWeight: '800' },
  brand: { color: '#5268B5', fontSize: 25, fontWeight: '800' },
  subtitle: { color: '#77736D', fontSize: 13, marginTop: 5, textAlign: 'center' },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 21,
    shadowColor: '#9AA9E9',
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  label: {
    color: '#343A35',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 13,
  },
  logo: {
    width: 130,
    height: 100,
    alignSelf: 'center',
    marginBottom: 12,
  },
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
  helperText: { color: '#97928A', fontSize: 11, marginTop: 7, lineHeight: 16 },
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
  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  mutedText: { color: '#85817B', fontSize: 13 },
  linkText: { color: '#5268B5', fontSize: 13, fontWeight: '800' },
});
