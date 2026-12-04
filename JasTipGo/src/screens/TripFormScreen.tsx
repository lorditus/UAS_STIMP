import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { AuthUser } from '../types/auth';
import { BasicApiResponse, TripDetail, TripStatus } from '../types/trip';
import { postApi } from '../services/api';

interface TripFormScreenProps {
  user: AuthUser;
  tripId: number | null;
  onBack: () => void;
  onSaved: () => void;
}

type DateField = 'departure' | 'return';

const statusOptions: Array<{ value: TripStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Aktif' },
  { value: 'departed', label: 'Berangkat' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
];

export default function TripFormScreen({ user, tripId, onBack, onSaved }: TripFormScreenProps) {
  const isEditing = tripId !== null;
  const [tripName, setTripName] = useState('');
  const [destination, setDestination] = useState('');
  // Nilai disimpan sebagai YYYY-MM-DD agar cocok dengan kolom DATE MySQL.
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TripStatus>('active');
  const [isLoading, setIsLoading] = useState(isEditing);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [iosDateField, setIosDateField] = useState<DateField | null>(null);
  const [iosPickerDate, setIosPickerDate] = useState(new Date());

  useEffect(() => {
    if (!tripId) return;
    let isMounted = true;

    const loadTrip = async () => {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await postApi<BasicApiResponse<TripDetail>>('get_trip_detail.php', {
          trip_id: tripId,
        });
        if (response.result !== 'success' || !response.data) {
          throw new Error(response.message || 'Data trip tidak ditemukan.');
        }
        if (!isMounted) return;
        const trip = response.data;
        setTripName(trip.trip_name || '');
        setDestination(trip.destination || '');
        setDepartureDate(String(trip.departure_date || '').slice(0, 10));
        setReturnDate(String(trip.return_date || '').slice(0, 10));
        setDescription(trip.description || '');
        setStatus(trip.status || 'active');
      } catch (error) {
        if (isMounted) setErrorMessage(error instanceof Error ? error.message : 'Gagal memuat data trip.');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void loadTrip();
    return () => {
      isMounted = false;
    };
  }, [tripId]);

  const getDateForField = (field: DateField) => {
    const value = field === 'departure' ? departureDate : returnDate;
    return parseIsoDate(value) || new Date();
  };

  const getMinimumDate = (field: DateField) => {
    if (field === 'return' && departureDate) return parseIsoDate(departureDate) || undefined;
    return undefined;
  };

  const applySelectedDate = (field: DateField, selectedDate: Date) => {
    const value = toIsoDate(selectedDate);
    if (field === 'departure') {
      setDepartureDate(value);
      // Jika tanggal berangkat dimajukan melewati tanggal kembali, samakan tanggal kembali.
      if (returnDate && returnDate < value) setReturnDate(value);
    } else {
      setReturnDate(value);
    }
  };

  const openDatePicker = (field: DateField) => {
    const initialDate = getDateForField(field);
    const minimumDate = getMinimumDate(field);

    if (field === 'return' && !departureDate) {
      Alert.alert('Pilih tanggal berangkat', 'Tentukan tanggal berangkat terlebih dahulu.');
      return;
    }

    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: initialDate,
        mode: 'date',
        display: 'calendar',
        minimumDate,
        onChange: (event, selectedDate) => {
          if (event.type === 'set' && selectedDate) applySelectedDate(field, selectedDate);
        },
      });
      return;
    }

    setIosPickerDate(initialDate);
    setIosDateField(field);
  };

  const saveTrip = async () => {
    if (!tripName.trim() || !destination.trim() || !departureDate || !returnDate) {
      Alert.alert('Data belum lengkap', 'Nama trip, tujuan, tanggal berangkat, dan tanggal kembali wajib diisi.');
      return;
    }

    if (!isValidDate(departureDate) || !isValidDate(returnDate)) {
      Alert.alert('Tanggal tidak valid', 'Pilih tanggal berangkat dan kembali melalui date picker.');
      return;
    }

    if (returnDate < departureDate) {
      Alert.alert('Tanggal tidak valid', 'Tanggal kembali tidak boleh lebih awal dari tanggal berangkat.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        trip_name: tripName.trim(),
        destination: destination.trim(),
        departure_date: departureDate,
        return_date: returnDate,
        description: description.trim(),
        status,
      };

      const response = isEditing
        ? await postApi<BasicApiResponse>('update_trip.php', { trip_id: tripId, ...payload })
        : await postApi<BasicApiResponse>('insert_trip.php', { jastiper_id: user.user_id, ...payload });

      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Trip gagal disimpan.');
      }

      Alert.alert('Berhasil', response.message || (isEditing ? 'Data trip berhasil diperbarui.' : 'Open Trip berhasil dibuat.'), [
        { text: 'OK', onPress: onSaved },
      ]);
    } catch (error) {
      Alert.alert('Gagal menyimpan trip', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#5268B5" />
        <Text style={styles.stateText}>Memuat data trip...</Text>
      </View>
    );
  }

  if (errorMessage) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.errorTitle}>Data trip tidak dapat dibuka</Text>
        <Text style={styles.stateText}>{errorMessage}</Text>
        <Pressable style={styles.primaryButton} onPress={onBack}>
          <Text style={styles.primaryButtonText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Text style={styles.topTitle}>{isEditing ? 'Edit Open Trip' : 'Buat Open Trip'}</Text>
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Informasi perjalanan</Text>
          <Field label="Nama Trip *" value={tripName} onChangeText={setTripName} placeholder="Contoh: Tokyo Autumn Shopping" />
          <Field label="Lokasi Tujuan *" value={destination} onChangeText={setDestination} placeholder="Contoh: Tokyo, Jepang" />

          <Text style={styles.fieldLabel}>Tanggal Berangkat *</Text>
          <Pressable style={styles.dateInput} onPress={() => openDatePicker('departure')}>
            <Text style={[styles.dateInputText, !departureDate && styles.datePlaceholder]}>
              {formatDateDisplay(departureDate) || 'Pilih tanggal berangkat'}
            </Text>
            <Text style={styles.dateIcon}>▦</Text>
          </Pressable>

          <Text style={styles.fieldLabel}>Tanggal Kembali *</Text>
          <Pressable style={styles.dateInput} onPress={() => openDatePicker('return')}>
            <Text style={[styles.dateInputText, !returnDate && styles.datePlaceholder]}>
              {formatDateDisplay(returnDate) || 'Pilih tanggal kembali'}
            </Text>
            <Text style={styles.dateIcon}>▦</Text>
          </Pressable>
          <Text style={styles.helperText}>Tanggal kembali harus sama dengan atau setelah tanggal berangkat.</Text>

          <Text style={styles.fieldLabel}>Deskripsi</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Ceritakan rencana perjalanan atau informasi trip..."
            placeholderTextColor="#AAA49B"
            multiline
            textAlignVertical="top"
            style={styles.textArea}
          />
          <Text style={styles.fieldLabel}>Status Trip</Text>
          <View style={styles.statusRow}>
            {statusOptions.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => setStatus(option.value)}
                style={[styles.statusOption, status === option.value && styles.statusOptionActive]}
              >
                <Text style={[styles.statusOptionText, status === option.value && styles.statusOptionTextActive]}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable
          disabled={isSaving}
          onPress={() => void saveTrip()}
          style={[styles.saveButton, isSaving && styles.disabledButton]}
        >
          {isSaving ? <ActivityIndicator color="#26345A" /> : <Text style={styles.saveButtonText}>{isEditing ? 'Simpan Perubahan' : 'Buat Open Trip'}</Text>}
        </Pressable>
      </ScrollView>

      {Platform.OS === 'ios' && (
        <Modal
          visible={iosDateField !== null}
          transparent
          animationType="slide"
          onRequestClose={() => setIosDateField(null)}
        >
          <Pressable style={styles.dateModalBackdrop} onPress={() => setIosDateField(null)}>
            <Pressable style={styles.dateModalCard} onPress={() => undefined}>
              <View style={styles.dateModalHeader}>
                <Text style={styles.dateModalTitle}>
                  {iosDateField === 'departure' ? 'Tanggal Berangkat' : 'Tanggal Kembali'}
                </Text>
                <Pressable
                  onPress={() => {
                    if (iosDateField) applySelectedDate(iosDateField, iosPickerDate);
                    setIosDateField(null);
                  }}
                >
                  <Text style={styles.dateModalDone}>Selesai</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={iosPickerDate}
                mode="date"
                display="spinner"
                minimumDate={iosDateField ? getMinimumDate(iosDateField) : undefined}
                onChange={(_event, selectedDate) => {
                  if (selectedDate) setIosPickerDate(selectedDate);
                }}
                locale="id_ID"
              />
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  return (
    <>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#AAA49B"
        style={styles.input}
      />
    </>
  );
}

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIsoDate(value: string): Date | null {
  if (!isValidDate(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0);
}

function formatDateDisplay(value: string) {
  const date = parseIsoDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 17 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  topTitleWrap: { marginLeft: 12, flex: 1 },
  topTitle: { color: '#252824', fontSize: 19, fontWeight: '900' },
  topSubtitle: { color: '#8A867E', fontSize: 10, marginTop: 3 },
  content: { paddingHorizontal: 18, paddingBottom: 35 },
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 17, borderWidth: 1, borderColor: '#EAE7E0' },
  sectionTitle: { color: '#252824', fontSize: 15, fontWeight: '900', marginBottom: 16 },
  fieldLabel: { color: '#575D56', fontSize: 10, fontWeight: '800', marginTop: 13, marginBottom: 7 },
  input: { borderWidth: 1, borderColor: '#E8E4DD', backgroundColor: '#FEFDFC', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 12, color: '#272C27' },
  dateInput: { minHeight: 44, borderWidth: 1, borderColor: '#E8E4DD', backgroundColor: '#FEFDFC', borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateInputText: { color: '#272C27', fontSize: 12 },
  datePlaceholder: { color: '#AAA49B' },
  dateIcon: { color: '#5268B5', fontSize: 19 },
  textArea: { minHeight: 95, borderWidth: 1, borderColor: '#E8E4DD', backgroundColor: '#FEFDFC', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 12, color: '#272C27' },
  helperText: { color: '#A19B92', fontSize: 9, marginTop: 7 },
  statusRow: { flexDirection: 'row', gap: 7, marginTop: 2, flexWrap: 'wrap' },
  statusOption: { borderWidth: 1, borderColor: '#E7E3DC', backgroundColor: '#FFFFFF', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 9 },
  statusOptionActive: { backgroundColor: '#99ACFF', borderColor: '#99ACFF' },
  statusOptionText: { color: '#77736C', fontSize: 10, fontWeight: '700' },
  statusOptionTextActive: { color: '#26345A' },
  saveButton: { marginTop: 16, borderRadius: 12, backgroundColor: '#99ACFF', alignItems: 'center', justifyContent: 'center', minHeight: 47 },
  saveButtonText: { color: '#26345A', fontSize: 12, fontWeight: '900' },
  disabledButton: { opacity: 0.6 },
  centerState: { flex: 1, backgroundColor: '#F5F3EF', alignItems: 'center', justifyContent: 'center', padding: 24 },
  stateText: { color: '#858078', fontSize: 11, textAlign: 'center', marginTop: 8 },
  errorTitle: { color: '#343A34', fontSize: 15, fontWeight: '800' },
  primaryButton: { backgroundColor: '#99ACFF', paddingHorizontal: 17, paddingVertical: 11, borderRadius: 10, marginTop: 15 },
  primaryButtonText: { color: '#26345A', fontSize: 11, fontWeight: '800' },
  dateModalBackdrop: { flex: 1, backgroundColor: 'rgba(22, 27, 23, 0.38)', justifyContent: 'flex-end' },
  dateModalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 26 },
  dateModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  dateModalTitle: { color: '#252824', fontSize: 14, fontWeight: '900' },
  dateModalDone: { color: '#5268B5', fontSize: 12, fontWeight: '900', padding: 8 },
});
