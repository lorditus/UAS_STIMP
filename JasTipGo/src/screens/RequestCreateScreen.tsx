import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AuthUser } from '../types/auth';
import { BasicApiResponse } from '../types/trip';
import { RequestTrip } from '../types/request';
import { postApi } from '../services/api';

interface RequestCreateScreenProps {
  user: AuthUser;
  onBack: () => void;
  onSaved: () => void;
}

export default function RequestCreateScreen({ user, onBack, onSaved }: RequestCreateScreenProps) {
  const [trips, setTrips] = useState<RequestTrip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<number | null>(null);
  const [productName, setProductName] = useState('');
  const [description, setDescription] = useState('');
  const [requestedQty, setRequestedQty] = useState('1');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadTrips = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      // Backend mengembalikan trip dengan status active atau departed.
      const response = await postApi<BasicApiResponse<RequestTrip[]>>('get_trips.php', {
        active_only: 1,
      });
      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Daftar Open Trip gagal dimuat.');
      }
      const availableTrips = response.data || [];
      setTrips(availableTrips);
      setSelectedTripId((current) =>
        current !== null && availableTrips.some((trip) => trip.id === current)
          ? current
          : availableTrips[0]?.id ?? null,
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  const submitRequest = async () => {
    const quantity = Number(requestedQty.replace(/[^0-9]/g, ''));
    if (!selectedTripId) {
      Alert.alert('Pilih Open Trip', 'Pilih perjalanan tujuan untuk request barang.');
      return;
    }
    if (!productName.trim()) {
      Alert.alert('Nama barang belum diisi', 'Masukkan nama barang yang ingin dititipkan.');
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      Alert.alert('Jumlah tidak valid', 'Jumlah request minimal 1 barang.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await postApi<BasicApiResponse>('add_request.php', {
        user_id: user.user_id,
        trip_id: selectedTripId,
        product_name: productName.trim(),
        description: description.trim(),
        requested_qty: quantity,
      });
      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Request barang gagal dikirim.');
      }
      Alert.alert('Request terkirim', response.message || 'Request barang berhasil dikirim.', [
        { text: 'Lihat status request', onPress: onSaved },
      ]);
    } catch (error) {
      Alert.alert('Request gagal', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerTextWrap}>
          <Text style={styles.topTitle}>Request Barang</Text>
          <Text style={styles.topSubtitle}>Ajukan barang yang belum tersedia di katalog</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#5268B5" />
          <Text style={styles.mutedText}>Memuat Open Trip aktif...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Text style={styles.emptyTitle}>Open Trip tidak dapat dimuat</Text>
          <Text style={styles.mutedText}>{errorMessage}</Text>
          <Pressable style={styles.primaryButton} onPress={() => void loadTrips()}>
            <Text style={styles.primaryButtonText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : trips.length === 0 ? (
        <View style={styles.centerState}>
          <Text style={styles.emptyTitle}>Belum ada Open Trip aktif</Text>
          <Text style={styles.mutedText}>
            Request hanya dapat diajukan untuk perjalanan dengan status Aktif atau Berangkat.
          </Text>
          <Pressable style={styles.secondaryButton} onPress={onBack}>
            <Text style={styles.secondaryButtonText}>Kembali</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.introCard}>
            <Text style={styles.introTitle}>Barang yang ingin dititipkan</Text>
            <Text style={styles.introText}>
              Pilih perjalanan tujuan, kemudian isi detail barang. Jastiper akan meninjau request ini.
            </Text>
          </View>

          <Text style={styles.fieldLabel}>PILIH OPEN TRIP</Text>
          <View style={styles.tripList}>
            {trips.map((trip) => {
              const selected = selectedTripId === trip.id;
              return (
                <Pressable
                  key={trip.id}
                  onPress={() => setSelectedTripId(trip.id)}
                  style={[styles.tripOption, selected && styles.tripOptionSelected]}
                >
                  <View style={styles.tripOptionText}>
                    <Text style={[styles.tripName, selected && styles.tripNameSelected]}>{trip.trip_name}</Text>
                    <Text style={styles.tripDestination}>{trip.destination}</Text>
                    <Text style={styles.tripDate}>
                      {formatDate(trip.departure_date)} – {formatDate(trip.return_date)}
                    </Text>
                  </View>
                  <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>NAMA BARANG</Text>
          <TextInput
            value={productName}
            onChangeText={setProductName}
            placeholder="Contoh: Olive Young Sunscreen"
            placeholderTextColor="#A6A198"
            style={styles.input}
            maxLength={150}
          />

          <Text style={styles.fieldLabel}>DESKRIPSI / DETAIL BARANG</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Tuliskan merek, ukuran, warna, atau detail lainnya"
            placeholderTextColor="#A6A198"
            style={[styles.input, styles.textArea]}
            multiline
            textAlignVertical="top"
            maxLength={1000}
          />

          <Text style={styles.fieldLabel}>JUMLAH YANG DIMINTA</Text>
          <TextInput
            value={requestedQty}
            onChangeText={(value: string) => setRequestedQty(value.replace(/[^0-9]/g, ''))}
            placeholder="1"
            placeholderTextColor="#A6A198"
            keyboardType="number-pad"
            style={styles.input}
            maxLength={4}
          />

          <Pressable
            style={[styles.primaryButton, isSubmitting && styles.buttonDisabled]}
            disabled={isSubmitting}
            onPress={() => void submitRequest()}
          >
            {isSubmitting ? <ActivityIndicator color="#26345A" /> : <Text style={styles.primaryButtonText}>Kirim Request Barang</Text>}
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}

function formatDate(value: string) {
  if (!value) return '-';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 16 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  headerTextWrap: { flex: 1, marginLeft: 12 },
  topTitle: { color: '#252824', fontSize: 18, fontWeight: '900' },
  topSubtitle: { color: '#8A867E', fontSize: 10, marginTop: 3 },
  content: { paddingHorizontal: 18, paddingBottom: 36 },
  introCard: { backgroundColor: '#99ACFF', borderRadius: 16, padding: 17, marginBottom: 22 },
  introTitle: { color: '#26345A', fontSize: 15, fontWeight: '900' },
  introText: { color: '#26345A', fontSize: 10, lineHeight: 16, marginTop: 6 },
  fieldLabel: { color: '#77736B', fontSize: 9, fontWeight: '900', letterSpacing: 0.8, marginBottom: 8, marginTop: 15 },
  tripList: { gap: 8 },
  tripOption: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EAE7E0', borderRadius: 13, padding: 13 },
  tripOptionSelected: { borderColor: '#99ACFF', backgroundColor: '#EEF1FF' },
  tripOptionText: { flex: 1 },
  tripName: { color: '#343A34', fontSize: 12, fontWeight: '900' },
  tripNameSelected: { color: '#5268B5' },
  tripDestination: { color: '#77736B', fontSize: 10, marginTop: 4 },
  tripDate: { color: '#A19B92', fontSize: 9, marginTop: 4 },
  radioOuter: { width: 19, height: 19, borderRadius: 10, borderWidth: 1.5, borderColor: '#C6C1B8', alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  radioOuterSelected: { borderColor: '#99ACFF' },
  radioInner: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#99ACFF' },
  input: { backgroundColor: '#FFFFFF', borderColor: '#E5E1D9', borderWidth: 1, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: '#343A34', fontSize: 12 },
  textArea: { minHeight: 100 },
  primaryButton: { backgroundColor: '#99ACFF', borderRadius: 11, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', marginTop: 23 },
  primaryButtonText: { color: '#26345A', fontSize: 12, fontWeight: '900' },
  buttonDisabled: { opacity: 0.55 },
  secondaryButton: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DEDAD2', borderRadius: 10, paddingHorizontal: 18, paddingVertical: 11, marginTop: 16 },
  secondaryButtonText: { color: '#5268B5', fontSize: 11, fontWeight: '800' },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 },
  mutedText: { color: '#89847C', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 8 },
  emptyTitle: { color: '#343A34', fontSize: 15, fontWeight: '900', textAlign: 'center' },
});
