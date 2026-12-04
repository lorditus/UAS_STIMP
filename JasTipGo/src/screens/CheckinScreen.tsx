import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import * as Location from 'expo-location';
import { AuthUser } from '../types/auth';
import { BasicApiResponse, Trip } from '../types/trip';
import { postApi, uploadImageApi } from '../services/api';

interface CheckinScreenProps {
  user: AuthUser;
  onBack: () => void;
  onOpenTrips: () => void;
}

interface CurrentGps {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

interface UploadedImageResponse extends BasicApiResponse {
  file_path?: string;
}

function getLocalDateValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isTripAvailableForCheckin(trip: Trip, today: string) {
  if (trip.status === 'departed') return true;
  if (trip.status !== 'active') return false;

  const departure = String(trip.departure_date || '').slice(0, 10);
  const returning = String(trip.return_date || '').slice(0, 10);
  return departure !== '' && returning !== '' && today >= departure && today <= returning;
}

function formatTripDate(value: string) {
  if (!value) return '-';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function CheckinScreen({ user, onBack, onOpenTrips }: CheckinScreenProps) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<number | null>(null);
  const [gps, setGps] = useState<CurrentGps | null>(null);
  const [locationName, setLocationName] = useState('');
  const [notes, setNotes] = useState('');
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isGettingGps, setIsGettingGps] = useState(false);
  const [isTakingSelfie, setIsTakingSelfie] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const today = useMemo(() => getLocalDateValue(), []);
  const eligibleTrips = useMemo(
    () => trips.filter((trip) => isTripAvailableForCheckin(trip, today)),
    [trips, today],
  );
  const selectedTrip = useMemo(
    () => eligibleTrips.find((trip) => Number(trip.id) === selectedTripId) || null,
    [eligibleTrips, selectedTripId],
  );

  const loadTrips = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await postApi<BasicApiResponse<Trip[]>>('get_trips.php', {
        jastiper_id: user.user_id,
      });
      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Daftar trip gagal dimuat.');
      }

      const nextTrips = response.data || [];
      setTrips(nextTrips);
      setSelectedTripId((current) => {
        if (current !== null && nextTrips.some((trip) => Number(trip.id) === current && isTripAvailableForCheckin(trip, today))) {
          return current;
        }
        return null;
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Gagal memuat daftar trip.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [today, user.user_id]);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  const selectTrip = (tripId: number) => {
    setSelectedTripId(tripId);
    setGps(null);
    setLocationName('');
    setSelfieUri(null);
    setNotes('');
  };

  const captureCurrentLocation = async () => {
    if (!selectedTrip) {
      Alert.alert('Pilih Open Trip', 'Pilih perjalanan yang akan digunakan untuk check-in.');
      return;
    }

    setIsGettingGps(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Izin lokasi diperlukan',
          permission.canAskAgain
            ? 'Izinkan JasTipGo mengakses lokasi saat aplikasi digunakan untuk melakukan check-in.'
            : 'Izin lokasi ditolak. Buka pengaturan aplikasi dan aktifkan izin lokasi.',
        );
        return;
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        Alert.alert('GPS belum aktif', 'Aktifkan layanan lokasi/GPS di pengaturan perangkat, lalu coba kembali.');
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        mayShowUserSettingsDialog: true,
      });

      const nextGps: CurrentGps = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      };
      setGps(nextGps);

      let detectedName = 'Lokasi GPS';
      try {
        const addresses = await Location.reverseGeocodeAsync({
          latitude: nextGps.latitude,
          longitude: nextGps.longitude,
        });
        const address = addresses[0];
        if (address) {
          const parts = [address.name, address.street, address.district, address.city, address.region]
            .filter((part): part is string => Boolean(part && part.trim()));
          if (parts.length > 0) detectedName = Array.from(new Set(parts)).join(', ');
        }
      } catch {
        // Koordinat GPS tetap bisa digunakan walaupun alamat tidak berhasil ditemukan.
      }
      setLocationName(detectedName);
    } catch (error) {
      Alert.alert(
        'Lokasi tidak dapat diambil',
        error instanceof Error ? error.message : 'Pastikan GPS aktif dan coba kembali.',
      );
    } finally {
      setIsGettingGps(false);
    }
  };

  const captureSelfie = async () => {
    if (!selectedTrip) {
      Alert.alert('Pilih Open Trip', 'Pilih perjalanan terlebih dahulu.');
      return;
    }

    setIsTakingSelfie(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Izin kamera diperlukan',
          permission.canAskAgain
            ? 'Izinkan JasTipGo menggunakan kamera untuk mengambil foto selfie check-in.'
            : 'Izin kamera ditolak. Buka pengaturan aplikasi dan aktifkan izin kamera.',
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        cameraType: ImagePicker.CameraType.front,
        allowsEditing: false,
        quality: 0.85,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      const actions = asset.width > 1200 ? [{ resize: { width: 1200 } }] : [];
      const prepared = await ImageManipulator.manipulateAsync(
        asset.uri,
        actions,
        {
          format: ImageManipulator.SaveFormat.PNG,
          compress: 0.8,
        },
      );

      if (!prepared.uri) throw new Error('File selfie tidak berhasil disiapkan.');
      setSelfieUri(prepared.uri);
    } catch (error) {
      Alert.alert(
        'Kamera tidak dapat digunakan',
        error instanceof Error ? error.message : 'Gagal mengambil foto selfie.',
      );
    } finally {
      setIsTakingSelfie(false);
    }
  };

  const saveCheckin = async () => {
    if (!selectedTrip) {
      Alert.alert('Pilih Open Trip', 'Pilih perjalanan yang akan digunakan untuk check-in.');
      return;
    }
    if (!gps) {
      Alert.alert('Lokasi belum diambil', 'Tekan tombol Ambil Lokasi Saat Ini terlebih dahulu.');
      return;
    }
    if (!selfieUri) {
      Alert.alert('Selfie belum diambil', 'Ambil foto selfie menggunakan kamera depan terlebih dahulu.');
      return;
    }

    setIsSaving(true);
    try {
      const uploadResponse = await uploadImageApi<UploadedImageResponse>(
        'uploadimage.php',
        user.user_id,
        selfieUri,
      );
      if (uploadResponse.result !== 'success' || !uploadResponse.file_path) {
        throw new Error(uploadResponse.message || 'Foto selfie gagal diunggah ke server.');
      }

      const checkinResponse = await postApi<BasicApiResponse>('checkin_gps.php', {
        trip_id: selectedTrip.id,
        latitude: gps.latitude,
        longitude: gps.longitude,
        location_name: locationName.trim() || 'Lokasi GPS',
        selfie_photo: uploadResponse.file_path,
        notes: notes.trim(),
      });

      if (checkinResponse.result !== 'success') {
        throw new Error(
          checkinResponse.message || checkinResponse.Error || 'Check-in gagal disimpan.',
        );
      }

      Alert.alert(
        'Check-in berhasil',
        checkinResponse.message || 'Lokasi dan foto selfie berhasil disimpan.',
      );
      setGps(null);
      setLocationName('');
      setSelfieUri(null);
      setNotes('');
      await loadTrips(true);
    } catch (error) {
      Alert.alert(
        'Check-in gagal',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan check-in.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Live Trip</Text>
        </View>
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>GPS</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void loadTrips(true)} />}
        contentContainerStyle={styles.content}
      >
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Check-in perjalanan</Text>
          <Text style={styles.infoText}>
            Pilih trip yang sedang berjalan, ambil koordinat GPS perangkat, lalu ambil selfie menggunakan kamera depan.
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleWrap}>
            <Text style={styles.sectionTitle}>Pilih Open Trip</Text>
          </View>
          <Pressable onPress={() => void loadTrips(true)} style={styles.refreshButton}>
            <Text style={styles.refreshButtonText}>Muat ulang</Text>
          </Pressable>
        </View>

        {isLoading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#5268B5" />
            <Text style={styles.stateText}>Memuat daftar perjalanan...</Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.stateCard}>
            <Text style={styles.errorTitle}>Trip gagal dimuat</Text>
            <Text style={styles.stateText}>{errorMessage}</Text>
            <Pressable style={styles.primaryButton} onPress={() => void loadTrips()}>
              <Text style={styles.primaryButtonText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : eligibleTrips.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Belum ada trip yang bisa check-in</Text>
            <Text style={styles.emptyText}>
              Check-in tersedia jika status trip sudah Berangkat, atau trip Aktif dan tanggal hari ini berada di antara tanggal berangkat dan kembali.
            </Text>
            <Pressable style={styles.secondaryButton} onPress={onOpenTrips}>
              <Text style={styles.secondaryButtonText}>Buka Open Trip Saya</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.tripList}>
            {eligibleTrips.map((trip) => {
              const isSelected = selectedTripId === Number(trip.id);
              return (
                <Pressable
                  key={trip.id}
                  onPress={() => selectTrip(Number(trip.id))}
                  style={[styles.tripCard, isSelected && styles.tripCardSelected]}
                >
                  <View style={styles.tripCardTop}>
                    <View style={styles.tripTitleWrap}>
                      <Text style={styles.tripName}>{trip.trip_name}</Text>
                      <Text style={styles.tripDestination}>{trip.destination}</Text>
                    </View>
                    <View style={[styles.statusBadge, trip.status === 'departed' && styles.statusBadgeLive]}>
                      <Text style={[styles.statusText, trip.status === 'departed' && styles.statusTextLive]}>
                        {trip.status === 'departed' ? 'Berangkat' : 'Aktif'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.tripDates}>
                    {formatTripDate(trip.departure_date)} – {formatTripDate(trip.return_date)}
                  </Text>
                  {isSelected && <Text style={styles.selectedLabel}>Trip dipilih untuk check-in</Text>}
                </Pressable>
              );
            })}
          </View>
        )}

        {selectedTrip && (
          <>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Lokasi GPS</Text>
              </View>
            </View>
            <View style={styles.formCard}>
              <Pressable
                style={[styles.primaryButton, isGettingGps && styles.buttonDisabled]}
                disabled={isGettingGps}
                onPress={() => void captureCurrentLocation()}
              >
                {isGettingGps ? (
                  <ActivityIndicator color="#26345A" />
                ) : (
                  <Text style={styles.primaryButtonText}>{gps ? 'Ambil Ulang Lokasi GPS' : '⌖  Ambil Lokasi Saat Ini'}</Text>
                )}
              </Pressable>

              {gps ? (
                <View style={styles.gpsResult}>
                  <View style={styles.gpsHeader}>
                    <View style={styles.gpsCheck}>
                      <Text style={styles.gpsCheckText}>✓</Text>
                    </View>
                    <Text style={styles.gpsReadyText}>Koordinat berhasil diperoleh</Text>
                  </View>
                  <Text style={styles.coordinateText}>Latitude: {gps.latitude.toFixed(7)}</Text>
                  <Text style={styles.coordinateText}>Longitude: {gps.longitude.toFixed(7)}</Text>
                  {gps.accuracy !== null && (
                    <Text style={styles.accuracyText}>Perkiraan akurasi: ±{Math.round(gps.accuracy)} meter</Text>
                  )}
                </View>
              ) : (
                <Text style={styles.helperText}>Koordinat GPS akan muncul setelah lokasi berhasil diambil.</Text>
              )}

              <Text style={styles.inputLabel}>Nama lokasi</Text>
              <TextInput
                value={locationName}
                onChangeText={setLocationName}
                placeholder="Nama tempat atau lokasi"
                placeholderTextColor="#A9A49B"
                style={styles.textInput}
              />
            </View>

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Foto Selfie</Text>
              </View>
            </View>
            <View style={styles.formCard}>
              {selfieUri ? (
                <View style={styles.selfiePreviewWrap}>
                  <Image source={{ uri: selfieUri }} style={styles.selfiePreview} />
                  <View style={styles.selfieActions}>
                    <View style={styles.photoReadyBadge}>
                      <Text style={styles.photoReadyText}>Selfie siap diunggah</Text>
                    </View>
                    <Pressable onPress={() => setSelfieUri(null)} style={styles.retakeButton}>
                      <Text style={styles.retakeText}>Hapus foto</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.cameraPlaceholder}>
                  <Text style={styles.cameraIcon}>◎</Text>
                  <Text style={styles.cameraTitle}>Belum ada foto selfie</Text>
                </View>
              )}
              <Pressable
                style={[styles.secondaryButton, isTakingSelfie && styles.buttonDisabled]}
                disabled={isTakingSelfie}
                onPress={() => void captureSelfie()}
              >
                {isTakingSelfie ? (
                  <ActivityIndicator color="#5268B5" />
                ) : (
                  <Text style={styles.secondaryButtonText}>{selfieUri ? 'Ambil Ulang Selfie' : 'Buka Kamera Depan'}</Text>
                )}
              </Pressable>
            </View>

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Catatan Check-in (Opsional)</Text>
              </View>
            </View>
            <View style={styles.formCard}>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Contoh: Tiba di toko dan mulai berbelanja..."
                placeholderTextColor="#A9A49B"
                multiline
                textAlignVertical="top"
                style={[styles.textInput, styles.notesInput]}
              />
            </View>

            <Pressable
              style={[styles.submitButton, (!gps || !selfieUri || isSaving) && styles.buttonDisabled]}
              disabled={!gps || !selfieUri || isSaving}
              onPress={() => void saveCheckin()}
            >
              {isSaving ? (
                <View style={styles.submitLoading}>
                  <ActivityIndicator color="#26345A" />
                  <Text style={styles.submitButtonText}>Mengunggah foto dan menyimpan...</Text>
                </View>
              ) : (
                <Text style={styles.submitButtonText}>Simpan Check-in</Text>
              )}
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 15 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  headerText: { flex: 1, marginLeft: 12 },
  title: { color: '#252824', fontSize: 19, fontWeight: '900' },
  subtitle: { color: '#8A867E', fontSize: 10, marginTop: 3 },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EEF1FF', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#99ACFF' },
  liveText: { color: '#5268B5', fontSize: 9, fontWeight: '900' },
  content: { paddingHorizontal: 18, paddingBottom: 40, gap: 12 },
  infoCard: { backgroundColor: '#99ACFF', borderRadius: 16, padding: 17 },
  infoTitle: { color: '#26345A', fontSize: 16, fontWeight: '900' },
  infoText: { color: '#26345A', fontSize: 10, lineHeight: 16, marginTop: 6 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  sectionTitleWrap: { flex: 1, paddingRight: 8 },
  sectionTitle: { color: '#292E29', fontSize: 14, fontWeight: '900' },
  sectionCaption: { color: '#969087', fontSize: 9, marginTop: 3, lineHeight: 14 },
  refreshButton: { backgroundColor: '#FFFFFF', borderRadius: 9, paddingHorizontal: 11, paddingVertical: 8, borderWidth: 1, borderColor: '#E8E4DC' },
  refreshButtonText: { color: '#5268B5', fontSize: 9, fontWeight: '800' },
  tripList: { gap: 9 },
  tripCard: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E9E5DE', padding: 14 },
  tripCardSelected: { borderColor: '#99ACFF', borderWidth: 2, backgroundColor: '#EEF1FF' },
  tripCardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  tripTitleWrap: { flex: 1 },
  tripName: { color: '#2B312B', fontSize: 12, fontWeight: '900' },
  tripDestination: { color: '#8A867E', fontSize: 10, marginTop: 4 },
  statusBadge: { backgroundColor: '#EEF1FF', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7 },
  statusBadgeLive: { backgroundColor: '#EEF1FF' },
  statusText: { color: '#6C786D', fontSize: 8, fontWeight: '800' },
  statusTextLive: { color: '#5268B5' },
  tripDates: { color: '#9A958C', fontSize: 9, marginTop: 11 },
  selectedLabel: { color: '#5268B5', fontSize: 9, fontWeight: '800', marginTop: 8 },
  stateCard: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderRadius: 15, padding: 24, borderWidth: 1, borderColor: '#ECE8E1' },
  stateText: { color: '#858078', fontSize: 10, textAlign: 'center', lineHeight: 16, marginTop: 8 },
  errorTitle: { color: '#A35E49', fontSize: 13, fontWeight: '900' },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 15, padding: 19, alignItems: 'center', borderWidth: 1, borderColor: '#ECE8E1' },
  emptyTitle: { color: '#303630', fontSize: 13, fontWeight: '900', textAlign: 'center' },
  emptyText: { color: '#858078', fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 7, marginBottom: 14 },
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 15, padding: 14, borderWidth: 1, borderColor: '#ECE8E1', gap: 11 },
  primaryButton: { backgroundColor: '#99ACFF', borderRadius: 11, minHeight: 43, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 11 },
  primaryButtonText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
  secondaryButton: { backgroundColor: '#EEF1FF', borderRadius: 11, minHeight: 42, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 },
  secondaryButtonText: { color: '#5268B5', fontSize: 10, fontWeight: '900' },
  buttonDisabled: { opacity: 0.55 },
  gpsResult: { backgroundColor: '#EEF1FF', borderRadius: 11, padding: 12, gap: 4 },
  gpsHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 3 },
  gpsCheck: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#EEF1FF', alignItems: 'center', justifyContent: 'center' },
  gpsCheckText: { color: '#5268B5', fontSize: 11, fontWeight: '900' },
  gpsReadyText: { color: '#5268B5', fontSize: 9, fontWeight: '900' },
  coordinateText: { color: '#536258', fontSize: 10, fontWeight: '700' },
  accuracyText: { color: '#8A978E', fontSize: 8, marginTop: 2 },
  helperText: { color: '#A09B92', fontSize: 9, lineHeight: 14 },
  inputLabel: { color: '#77736C', fontSize: 9, fontWeight: '800', marginTop: 2 },
  textInput: { borderWidth: 1, borderColor: '#E8E4DD', backgroundColor: '#FCFBF9', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: '#343A34', fontSize: 11 },
  notesInput: { minHeight: 88 },
  selfiePreviewWrap: { gap: 8 },
  selfiePreview: { width: '100%', height: 270, borderRadius: 12, backgroundColor: '#EEECE7', resizeMode: 'cover' },
  selfieActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  photoReadyBadge: { backgroundColor: '#EEF1FF', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  photoReadyText: { color: '#5268B5', fontSize: 8, fontWeight: '800' },
  retakeButton: { paddingHorizontal: 9, paddingVertical: 6 },
  retakeText: { color: '#A35E49', fontSize: 9, fontWeight: '800' },
  cameraPlaceholder: { minHeight: 140, borderRadius: 12, backgroundColor: '#F8F7F4', alignItems: 'center', justifyContent: 'center', padding: 16 },
  cameraIcon: { color: '#5268B5', fontSize: 34, marginBottom: 5 },
  cameraTitle: { color: '#454D45', fontSize: 11, fontWeight: '900', marginBottom: 4 },
  submitButton: { backgroundColor: '#99ACFF', borderRadius: 12, minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 13, marginTop: 4 },
  submitButtonText: { color: '#26345A', fontSize: 11, fontWeight: '900' },
  submitLoading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  footerNote: { textAlign: 'center', color: '#A49E95', fontSize: 8, lineHeight: 13, paddingHorizontal: 12 },
  secondaryButtonTextUnused: { color: '#5268B5' },
});
