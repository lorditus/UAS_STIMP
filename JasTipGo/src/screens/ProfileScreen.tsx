import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { AuthUser } from '../types/auth';
import { postApi, uploadImageApi } from '../services/api';
import { getImageUrl } from '../services/image';
import { formatRupiah } from '../utils/currency';

type ProfileData = {
  user_id: number;
  name: string;
  email: string;
  phone: string | null;
  profile_photo: string | null;
  created_at: string | null;
  balance: number;
  avg_rating: number;
  total_reviews: number;
  roles: Array<'penitip' | 'jastiper'>;
};

type ProfileResponse = {
  result: 'success' | 'error';
  message?: string;
  data?: ProfileData;
};

type BasicResponse = {
  result: 'success' | 'error' | 'fail';
  message?: string;
  Error?: string;
};

type UploadResponse = BasicResponse & {
  file_path?: string;
};

interface ProfileScreenProps {
  user: AuthUser;
  onBack: () => void;
  onUserUpdated: (updates: Partial<Pick<AuthUser, 'name' | 'phone' | 'profile_photo'>>) => Promise<void> | void;
}

export default function ProfileScreen({ user, onBack, onUserUpdated }: ProfileScreenProps) {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [name, setName] = useState(user.name || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadProfile = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await postApi<ProfileResponse>('get_profile.php', {
        user_id: user.user_id,
      });
      if (response.result !== 'success' || !response.data) {
        throw new Error(response.message || 'Data profil tidak dapat dimuat.');
      }

      setProfile(response.data);
      setName(response.data.name || user.name || '');
      setPhone(response.data.phone || '');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat profil.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user.user_id, user.name]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const profilePhotoUri = useMemo(() => {
    if (selectedPhoto) return selectedPhoto;
    return getImageUrl(profile?.profile_photo || user.profile_photo);
  }, [profile?.profile_photo, selectedPhoto, user.profile_photo]);

  const preparePhoto = async (uri: string, width: number) => {
    try {
      const actions = width > 1000 ? [{ resize: { width: 1000 } }] : [];
      const processed = await ImageManipulator.manipulateAsync(uri, actions, {
        format: ImageManipulator.SaveFormat.PNG,
        compress: 0.8,
      });
      if (!processed.uri) throw new Error('File foto hasil pemrosesan tidak ditemukan.');
      setSelectedPhoto(processed.uri);
    } catch (error) {
      Alert.alert(
        'Foto tidak dapat diproses',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses foto.',
      );
    }
  };

  const chooseFromGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });
      if (!result.canceled && result.assets?.[0]) {
        await preparePhoto(result.assets[0].uri, result.assets[0].width || 0);
      }
    } catch (error) {
      Alert.alert('Galeri tidak dapat dibuka', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    }
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Izin kamera diperlukan', 'Izinkan akses kamera untuk mengambil foto profil.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });
      if (!result.canceled && result.assets?.[0]) {
        await preparePhoto(result.assets[0].uri, result.assets[0].width || 0);
      }
    } catch (error) {
      Alert.alert('Kamera tidak dapat dibuka', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    }
  };

  const openPhotoOptions = () => {
    Alert.alert('Foto Profil', 'Pilih sumber foto yang ingin digunakan.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Pilih dari Galeri', onPress: () => void chooseFromGallery() },
      { text: 'Ambil Foto', onPress: () => void takePhoto() },
    ]);
  };

  const saveProfile = async () => {
    const cleanName = name.trim();
    const cleanPhone = phone.trim();

    if (!cleanName) {
      Alert.alert('Nama wajib diisi', 'Masukkan nama yang ingin ditampilkan pada profil.');
      return;
    }

    setIsSaving(true);
    Keyboard.dismiss();

    try {
      let uploadedPhotoPath = '';

      if (selectedPhoto) {
        const upload = await uploadImageApi<UploadResponse>(
          'uploadimage.php',
          user.user_id,
          selectedPhoto,
        );
        if (upload.result !== 'success' || !upload.file_path) {
          throw new Error(upload.message || upload.Error || 'Foto profil gagal diunggah.');
        }
        uploadedPhotoPath = upload.file_path;
      }

      const update = await postApi<BasicResponse>('update_profile.php', {
        user_id: user.user_id,
        name: cleanName,
        phone: cleanPhone,
        // String kosong berarti backend hanya memperbarui nama dan nomor telepon.
        profile_photo: uploadedPhotoPath,
      });

      if (update.result !== 'success') {
        throw new Error(update.message || update.Error || 'Profil gagal diperbarui.');
      }

      const updates: Partial<Pick<AuthUser, 'name' | 'phone' | 'profile_photo'>> = {
        name: cleanName,
        phone: cleanPhone,
      };
      if (uploadedPhotoPath) updates.profile_photo = uploadedPhotoPath;

      await onUserUpdated(updates);
      setSelectedPhoto(null);
      setProfile((current) => current ? {
        ...current,
        name: cleanName,
        phone: cleanPhone,
        profile_photo: uploadedPhotoPath || current.profile_photo,
      } : current);

      Alert.alert('Profil berhasil diperbarui', 'Informasi akun kamu sudah disimpan.');
    } catch (error) {
      Alert.alert(
        'Gagal menyimpan profil',
        error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const joinedDate = profile?.created_at
    ? new Date(profile.created_at.replace(' ', 'T')).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    : '-';

  if (isLoading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#99ACFF" />
        <Text style={styles.stateText}>Memuat profil...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack} disabled={isSaving}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Profil Saya</Text>
        </View>
      </View>

      {errorMessage ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Profil belum dapat dimuat</Text>
          <Text style={styles.errorText}>{errorMessage}</Text>
          <Pressable style={styles.retryButton} onPress={() => void loadProfile()}>
            <Text style={styles.retryText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void loadProfile(true)} />}
          contentContainerStyle={styles.content}
        >
          <View style={styles.profileCard}>
            <Pressable onPress={openPhotoOptions} disabled={isSaving} style={styles.avatarButton}>
              {profilePhotoUri ? (
                <Image source={{ uri: profilePhotoUri }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarInitial}>{(name || user.name || 'J').charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <View style={styles.cameraBadge}><Text style={styles.cameraBadgeText}>＋</Text></View>
            </Pressable>
            <Text style={styles.profileName}>{profile?.name || user.name}</Text>
            <Text style={styles.profileEmail}>{profile?.email || user.email}</Text>
            <View style={styles.roleRow}>
              {(profile?.roles?.length ? profile.roles : user.roles).map((role) => (
                <View key={role} style={[styles.roleChip, role === user.active_role && styles.roleChipActive]}>
                  <Text style={[styles.roleChipText, role === user.active_role && styles.roleChipTextActive]}>
                    {role === 'penitip' ? 'Penitip' : 'Jastiper'}{role === user.active_role ? ' · Aktif' : ''}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={styles.photoHint}>Ketuk foto untuk mengganti foto profil</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>SALDO</Text>
              <Text style={styles.statValue}>{formatRupiah(profile?.balance ?? user.balance)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>RATING DITERIMA</Text>
              <Text style={styles.statValue}>{Number(profile?.avg_rating || 0).toFixed(1)} ★</Text>
              <Text style={styles.statHint}>{profile?.total_reviews ?? 0} ulasan</Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Informasi Akun</Text>
            <Text style={styles.label}>Nama lengkap</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Masukkan nama lengkap"
              placeholderTextColor="#929BB8"
              autoCapitalize="words"
              editable={!isSaving}
              returnKeyType="next"
              style={styles.input}
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              value={profile?.email || user.email}
              editable={false}
              selectTextOnFocus
              style={[styles.input, styles.readOnlyInput]}
            />

            <Text style={styles.label}>Nomor telepon</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Contoh: 081234567890"
              placeholderTextColor="#929BB8"
              keyboardType="phone-pad"
              editable={!isSaving}
              maxLength={20}
              style={styles.input}
            />

            <Text style={styles.label}>Bergabung sejak</Text>
            <TextInput value={joinedDate} editable={false} style={[styles.input, styles.readOnlyInput]} />

            <Pressable onPress={() => void saveProfile()} disabled={isSaving} style={[styles.saveButton, isSaving && styles.disabledButton]}>
              {isSaving ? <ActivityIndicator color="#26345A" /> : <Text style={styles.saveButtonText}>Simpan Perubahan</Text>}
            </Pressable>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 14 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E3E7F7' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  headerText: { flex: 1, marginLeft: 12 },
  title: { color: '#252824', fontSize: 18, fontWeight: '900' },
  subtitle: { color: '#858A9A', fontSize: 10, marginTop: 3 },
  refreshButton: { paddingHorizontal: 9, paddingVertical: 8 },
  refreshText: { color: '#5268B5', fontSize: 10, fontWeight: '800' },
  content: { paddingHorizontal: 18, paddingBottom: 40, gap: 13 },
  profileCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20, borderWidth: 1, borderColor: '#E8EAF4' },
  avatarButton: { position: 'relative', marginBottom: 12 },
  avatar: { width: 92, height: 92, borderRadius: 46, backgroundColor: '#EEF1FF' },
  avatarPlaceholder: { width: 92, height: 92, borderRadius: 46, backgroundColor: '#99ACFF', alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: '#26345A', fontSize: 36, fontWeight: '900' },
  cameraBadge: { position: 'absolute', right: 0, bottom: 0, width: 27, height: 27, borderRadius: 14, backgroundColor: '#5268B5', borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  cameraBadgeText: { color: '#FFFFFF', fontSize: 19, lineHeight: 22, fontWeight: '700', marginTop: -2 },
  profileName: { color: '#292E3C', fontSize: 18, fontWeight: '900' },
  profileEmail: { color: '#858A9A', fontSize: 11, marginTop: 4 },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, justifyContent: 'center', marginTop: 12 },
  roleChip: { backgroundColor: '#F0F2FA', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6 },
  roleChipActive: { backgroundColor: '#E7ECFF', borderWidth: 1, borderColor: '#99ACFF' },
  roleChipText: { color: '#79819A', fontSize: 9, fontWeight: '700' },
  roleChipTextActive: { color: '#40568F' },
  photoHint: { color: '#9AA0B0', fontSize: 9, marginTop: 10 },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 15, padding: 14, borderWidth: 1, borderColor: '#E8EAF4' },
  statLabel: { color: '#9298AA', fontSize: 8, fontWeight: '900', letterSpacing: 0.7 },
  statValue: { color: '#303649', fontSize: 15, fontWeight: '900', marginTop: 8 },
  statHint: { color: '#9298AA', fontSize: 9, marginTop: 3 },
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 18, borderWidth: 1, borderColor: '#E8EAF4' },
  sectionTitle: { color: '#292E3C', fontSize: 15, fontWeight: '900', marginBottom: 7 },
  label: { color: '#444B60', fontSize: 10, fontWeight: '800', marginTop: 14, marginBottom: 7 },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#E0E4F0', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 11, color: '#303649', fontSize: 12, backgroundColor: '#FBFBFE' },
  readOnlyInput: { backgroundColor: '#F3F4F8', color: '#858A9A' },
  helperText: { color: '#9AA0B0', fontSize: 9, lineHeight: 14, marginTop: 5 },
  saveButton: { backgroundColor: '#99ACFF', borderRadius: 12, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 23 },
  saveButtonText: { color: '#26345A', fontSize: 12, fontWeight: '900' },
  disabledButton: { opacity: 0.6 },
  centerState: { flex: 1, backgroundColor: '#F5F3EF', alignItems: 'center', justifyContent: 'center', padding: 24 },
  stateText: { color: '#858A9A', fontSize: 11, marginTop: 10, textAlign: 'center' },
  errorCard: { margin: 20, marginTop: 30, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#E8EAF4' },
  errorTitle: { color: '#303649', fontSize: 14, fontWeight: '900' },
  errorText: { color: '#858A9A', fontSize: 11, lineHeight: 17, marginTop: 7 },
  retryButton: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 9, backgroundColor: '#99ACFF', marginTop: 14 },
  retryText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
});
