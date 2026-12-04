import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AuthUser } from '../types/auth';
import { BasicApiResponse, Trip, TripStatus } from '../types/trip';
import { postApi } from '../services/api';
export { formatRupiah } from '../utils/currency';

interface TripsScreenProps {
  user: AuthUser;
  onBack: () => void;
  onCreateTrip: () => void;
  onOpenTrip: (tripId: number) => void;
}

const statusFilters: Array<{ label: string; value: TripStatus | 'all' }> = [
  { label: 'Semua', value: 'all' },
  { label: 'Draft', value: 'draft' },
  { label: 'Aktif', value: 'active' },
  { label: 'Berangkat', value: 'departed' },
  { label: 'Selesai', value: 'completed' },
  { label: 'Batal', value: 'cancelled' },
];

export default function TripsScreen({ user, onBack, onCreateTrip, onOpenTrip }: TripsScreenProps) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<TripStatus | 'all'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadTrips = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const params: Record<string, string | number> = { jastiper_id: user.user_id };
      if (selectedStatus !== 'all') params.status = selectedStatus;

      const response = await postApi<BasicApiResponse<Trip[]>>('get_trips.php', params);
      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Daftar Open Trip gagal dimuat.');
      }
      setTrips(response.data || []);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat trip.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [selectedStatus, user.user_id]);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Text style={styles.topTitle}>Open Trip Saya</Text>
        </View>
        <Pressable style={styles.addButton} onPress={onCreateTrip}>
          <Text style={styles.addButtonText}>+ Trip</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        style={styles.filterViewport}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {statusFilters.map((filter) => (
          <Pressable
            key={filter.value}
            onPress={() => setSelectedStatus(filter.value)}
            style={[styles.filterChip, selectedStatus === filter.value && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, selectedStatus === filter.value && styles.filterTextActive]}>
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#5268B5" />
          <Text style={styles.stateText}>Memuat Open Trip...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Text style={styles.errorTitle}>Tidak dapat memuat trip</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <Pressable style={styles.retryButton} onPress={() => void loadTrips()}>
            <Text style={styles.retryText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void loadTrips(true)} />}
          contentContainerStyle={styles.listContent}
        >
          {trips.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Belum ada Open Trip</Text>
              <Text style={styles.emptyText}>Buat perjalanan pertamamu agar penitip bisa melihat katalog barang.</Text>
              <Pressable style={styles.primaryButton} onPress={onCreateTrip}>
                <Text style={styles.primaryButtonText}>Buat Open Trip</Text>
              </Pressable>
            </View>
          ) : (
            trips.map((trip) => (
              <Pressable
                key={trip.id}
                style={({ pressed }) => [styles.tripCard, pressed && styles.pressed]}
                onPress={() => onOpenTrip(trip.id)}
              >
                <View style={styles.tripCardTop}>
                  <View style={styles.tripCardTitleWrap}>
                    <Text style={styles.tripName}>{trip.trip_name}</Text>
                    <Text style={styles.tripDestination}>{trip.destination}</Text>
                  </View>
                  <StatusBadge status={trip.status} />
                </View>
                <View style={styles.dateRow}>
                  <View style={styles.dateBlock}>
                    <Text style={styles.dateLabel}>BERANGKAT</Text>
                    <Text style={styles.dateValue}>{formatDate(trip.departure_date)}</Text>
                  </View>
                  <View style={styles.dateDivider} />
                  <View style={styles.dateBlock}>
                    <Text style={styles.dateLabel}>KEMBALI</Text>
                    <Text style={styles.dateValue}>{formatDate(trip.return_date)}</Text>
                  </View>
                </View>
                <View style={styles.tripCardBottom}>
                  <Text style={styles.productCount}>{trip.total_products ?? 0} barang dalam katalog</Text>
                  <Text style={styles.openDetail}>Kelola trip  ›</Text>
                </View>
              </Pressable>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

export function StatusBadge({ status }: { status: TripStatus }) {
  const label: Record<TripStatus, string> = {
    draft: 'Draft',
    active: 'Aktif',
    departed: 'Berangkat',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
  };
  return (
    <View style={styles.statusBadge}>
      <Text style={styles.statusBadgeText}>{label[status] || status}</Text>
    </View>
  );
}

export function formatDate(value: string) {
  if (!value) return '-';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 17, backgroundColor: '#F5F3EF' },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  topTitleWrap: { flex: 1, marginLeft: 12 },
  topTitle: { color: '#252824', fontSize: 19, fontWeight: '900' },
  topSubtitle: { color: '#8A867E', fontSize: 10, marginTop: 3 },
  addButton: { backgroundColor: '#99ACFF', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 10 },
  addButtonText: { color: '#26345A', fontSize: 11, fontWeight: '800' },
  filterViewport: { height: 44, flexGrow: 0, flexShrink: 0 },
  filterRow: { paddingHorizontal: 18, alignItems: 'center', gap: 7 },
  filterChip: { borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E4DD' },
  filterChipActive: { backgroundColor: '#99ACFF', borderColor: '#99ACFF' },
  filterText: { color: '#77736C', fontSize: 10, fontWeight: '700' },
  filterTextActive: { color: '#26345A' },
  listContent: { paddingHorizontal: 18, paddingBottom: 35, gap: 12 },
  tripCard: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 16, borderWidth: 1, borderColor: '#EAE7E0' },
  tripCardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 9 },
  tripCardTitleWrap: { flex: 1 },
  tripName: { color: '#252B26', fontSize: 15, fontWeight: '900' },
  tripDestination: { color: '#858078', fontSize: 11, marginTop: 4 },
  statusBadge: { backgroundColor: '#EEF1FF', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  statusBadgeText: { color: '#5268B5', fontSize: 9, fontWeight: '800' },
  dateRow: { flexDirection: 'row', alignItems: 'center', marginTop: 17, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#F0EDE7' },
  dateBlock: { flex: 1 },
  dateLabel: { color: '#AAA49A', fontSize: 8, fontWeight: '800', letterSpacing: 0.8 },
  dateValue: { color: '#373C37', fontSize: 11, fontWeight: '700', marginTop: 5 },
  dateDivider: { width: 1, height: 28, backgroundColor: '#EAE6DF', marginHorizontal: 12 },
  tripCardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  productCount: { color: '#8D887F', fontSize: 10 },
  openDetail: { color: '#5268B5', fontSize: 10, fontWeight: '900' },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 22, alignItems: 'center', marginTop: 20, borderWidth: 1, borderColor: '#EAE7E0' },
  emptyTitle: { color: '#252824', fontSize: 16, fontWeight: '900' },
  emptyText: { color: '#8B867D', textAlign: 'center', fontSize: 11, lineHeight: 17, marginTop: 7, marginBottom: 16 },
  primaryButton: { borderRadius: 11, backgroundColor: '#99ACFF', paddingHorizontal: 17, paddingVertical: 11 },
  primaryButtonText: { color: '#26345A', fontSize: 11, fontWeight: '800' },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 26 },
  stateText: { color: '#858078', fontSize: 11, textAlign: 'center', lineHeight: 17, marginTop: 8 },
  errorTitle: { color: '#343A34', fontSize: 15, fontWeight: '800' },
  retryButton: { backgroundColor: '#99ACFF', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 9, marginTop: 15 },
  retryText: { color: '#26345A', fontSize: 11, fontWeight: '800' },
  pressed: { opacity: 0.83 },
});
