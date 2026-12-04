import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Marker, Polyline, Region } from 'react-native-maps';
import { API_BASE_URL } from '../config/api';
import { postApi } from '../services/api';
import { AuthUser } from '../types/auth';
import { BasicApiResponse } from '../types/trip';

interface TrackingScreenProps {
  user: AuthUser;
  onBack: () => void;
}

interface TrackingListTrip {
  trip_id: number;
  trip_name: string;
  destination: string;
  jastiper_id: number;
  jastiper_name: string;
  status?: string;
}

interface TrackingTrip {
  id: number;
  trip_id: number;
  trip_name?: string;
  destination?: string;
  trip_status?: string;
  jastiper_name?: string;
  latitude: number;
  longitude: number;
  location_name: string | null;
  selfie_photo: string | null;
  notes: string | null;
  checked_in_at: string;
}

const DEFAULT_REGION: Region = {
  latitude: -2.5,
  longitude: 118,
  latitudeDelta: 25,
  longitudeDelta: 25,
};

function getPhotoUrl(path: string | null) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function formatDateTime(value: string) {
  if (!value) return '-';
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusLabel(status: string) {
  if (status === 'departed') return 'Berangkat';
  if (status === 'active') return 'Aktif';
  if (status === 'completed') return 'Selesai';
  return status || 'Trip';
}

export default function TrackingScreen({ user, onBack }: TrackingScreenProps) {
  const isJastiper = user.active_role === 'jastiper';
  const [trips, setTrips] = useState<TrackingListTrip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<number | null>(null);
  const [checkins, setCheckins] = useState<TrackingTrip[]>([]);
  const [selectedCheckinId, setSelectedCheckinId] = useState<number | null>(null);
  const [isLoadingTrips, setIsLoadingTrips] = useState(true);
  const [isLoadingTracking, setIsLoadingTracking] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [trackingError, setTrackingError] = useState('');

  const selectedTrip = useMemo(
    () => trips.find((trip) => Number(trip.trip_id) === selectedTripId) || null,
    [trips, selectedTripId],
  );

  const selectedCheckin = useMemo(
    () => checkins.find((item) => Number(item.id) === selectedCheckinId) || checkins[0] || null,
    [checkins, selectedCheckinId],
  );

  const chronologicalCheckins = useMemo(
    () => [...checkins].sort((a, b) => new Date(a.checked_in_at.replace(' ', 'T')).getTime() - new Date(b.checked_in_at.replace(' ', 'T')).getTime()),
    [checkins],
  );

  const mapRegion = useMemo<Region>(() => {
    const point = selectedCheckin || checkins[0];
    if (!point) return DEFAULT_REGION;
    return {
      latitude: Number(point.latitude),
      longitude: Number(point.longitude),
      latitudeDelta: 0.06,
      longitudeDelta: 0.06,
    };
  }, [selectedCheckin, checkins]);

  const loadTrips = useCallback(async (showLoader = true) => {
    if (showLoader) setIsLoadingTrips(true);
    setErrorMessage('');

    try {
      let nextTrips: TrackingListTrip[] = [];

      if (isJastiper) {
        // Jastiper melihat seluruh Open Trip miliknya, bukan daftar pesanan pembeli.
        const response = await postApi<BasicApiResponse<Array<{
          id: number;
          jastiper_id: number;
          jastiper_name?: string;
          trip_name: string;
          destination: string;
          status: string;
        }>>>('get_trips.php', {
          jastiper_id: user.user_id,
        });

        if (response.result !== 'success') {
          throw new Error(response.message || response.Error || 'Daftar Open Trip gagal dimuat.');
        }

        nextTrips = (response.data || []).map((trip) => ({
          trip_id: Number(trip.id),
          trip_name: trip.trip_name,
          destination: trip.destination,
          jastiper_id: Number(trip.jastiper_id),
          jastiper_name: trip.jastiper_name || user.name,
          status: trip.status,
        })).filter((trip) => trip.trip_id > 0);
      } else {
        // Penitip hanya melihat trip yang terkait dengan pesanan miliknya.
        const response = await postApi<BasicApiResponse<Array<{
          trip_id: number;
          trip_name: string;
          destination: string;
          jastiper_id: number;
          jastiper_name: string;
          status: string;
        }>>>('get_orders.php', {
          buyer_id: user.user_id,
        });

        if (response.result !== 'success') {
          throw new Error(response.message || response.Error || 'Daftar perjalanan gagal dimuat.');
        }

        const uniqueTrips = new Map<number, TrackingListTrip>();
        (response.data || []).forEach((order) => {
          const tripId = Number(order.trip_id);
          if (tripId > 0 && order.status !== 'cancelled' && !uniqueTrips.has(tripId)) {
            uniqueTrips.set(tripId, {
              trip_id: tripId,
              trip_name: order.trip_name,
              destination: order.destination,
              jastiper_id: Number(order.jastiper_id),
              jastiper_name: order.jastiper_name,
              status: order.status,
            });
          }
        });
        nextTrips = Array.from(uniqueTrips.values());
      }

      setTrips(nextTrips);
      setSelectedTripId((current) => {
        if (current !== null && nextTrips.some((trip) => trip.trip_id === current)) return current;
        return nextTrips[0]?.trip_id ?? null;
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Gagal memuat perjalanan.');
      setTrips([]);
      setSelectedTripId(null);
    } finally {
      setIsLoadingTrips(false);
    }
  }, [isJastiper, user.user_id, user.name]);

  const loadTracking = useCallback(async (tripId: number) => {
    setIsLoadingTracking(true);
    setTrackingError('');
    setCheckins([]);
    setSelectedCheckinId(null);

    try {
      const response = await postApi<BasicApiResponse<TrackingTrip[]>>('get_tracking.php', {
        trip_id: tripId,
      });

      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Riwayat check-in gagal dimuat.');
      }

      const rows = (response.data || []).filter((item) =>
        Number.isFinite(Number(item.latitude)) &&
        Number.isFinite(Number(item.longitude)) &&
        Number(item.latitude) !== 0 &&
        Number(item.longitude) !== 0,
      );
      setCheckins(rows);
      setSelectedCheckinId(rows[0]?.id ?? null);
    } catch (error) {
      setTrackingError(error instanceof Error ? error.message : 'Gagal memuat riwayat check-in.');
    } finally {
      setIsLoadingTracking(false);
    }
  }, []);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  useEffect(() => {
    if (selectedTripId !== null) {
      void loadTracking(selectedTripId);
    } else {
      setCheckins([]);
      setSelectedCheckinId(null);
    }
  }, [selectedTripId, loadTracking]);

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      await loadTrips(false);
      if (selectedTripId !== null) await loadTracking(selectedTripId);
    } finally {
      setIsRefreshing(false);
    }
  };

  const renderTripList = () => {
    if (isLoadingTrips) {
      return (
        <View style={styles.stateCard}>
          <ActivityIndicator color="#5268B5" size="large" />
          <Text style={styles.stateText}>{isJastiper ? 'Memuat Open Trip milikmu...' : 'Memuat perjalanan dari pesanan kamu...'}</Text>
        </View>
      );
    }

    if (errorMessage) {
      return (
        <View style={styles.stateCard}>
          <Text style={styles.errorTitle}>Perjalanan gagal dimuat</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <Pressable style={styles.retryButton} onPress={() => void loadTrips()}>
            <Text style={styles.retryText}>Coba lagi</Text>
          </Pressable>
        </View>
      );
    }

    if (trips.length === 0) {
      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>{isJastiper ? 'Belum ada Open Trip' : 'Belum ada perjalanan untuk dilacak'}</Text>
          <Text style={styles.emptyText}>
            {isJastiper
              ? 'Buat Open Trip terlebih dahulu. Riwayat check-in akan muncul di sini setelah kamu melakukan check-in.'
              : 'Perjalanan Jastiper akan muncul di sini setelah kamu memiliki pesanan yang terkait dengan Open Trip.'}
          </Text>
        </View>
      );
    }

    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tripChips}>
        {trips.map((trip) => {
          const active = Number(trip.trip_id) === selectedTripId;
          return (
            <Pressable
              key={trip.trip_id}
              style={[styles.tripChip, active && styles.tripChipActive]}
              onPress={() => setSelectedTripId(Number(trip.trip_id))}
            >
              <Text style={[styles.tripChipTitle, active && styles.tripChipTitleActive]} numberOfLines={1}>
                {trip.trip_name || `Trip #${trip.trip_id}`}
              </Text>
              <Text style={[styles.tripChipDestination, active && styles.tripChipTitleActive]} numberOfLines={1}>
                {trip.destination || 'Destinasi'}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>{isJastiper ? 'Riwayat Live Trip Saya' : 'Tracking Jastiper'}</Text>
        </View>
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>MAP</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void refresh()} />}
        contentContainerStyle={styles.content}
      >
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>{isJastiper ? 'Pantau riwayat perjalananmu' : 'Pantau perjalanan Jastiper'}</Text>
          <Text style={styles.infoText}>
            {isJastiper
              ? 'Pilih salah satu Open Trip milikmu untuk melihat semua titik check-in, foto selfie, waktu, dan catatan lokasi yang sudah kamu simpan.'
              : 'Pilih perjalanan dari pesanan kamu untuk melihat titik check-in, foto selfie, waktu, dan catatan lokasi yang dibagikan Jastiper.'}
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.sectionTextWrap}>
            <Text style={styles.sectionTitle}>{isJastiper ? 'Open Trip Saya' : 'Perjalanan dari pesanan saya'}</Text>
          </View>
          <Pressable style={styles.refreshButton} onPress={() => void refresh()}>
            <Text style={styles.refreshText}>Muat ulang</Text>
          </Pressable>
        </View>

        {renderTripList()}

        {selectedTrip && (
          <>
            <View style={styles.tripSummary}>
              <Text style={styles.tripSummaryName}>{selectedTrip.trip_name}</Text>
              <Text style={styles.tripSummaryDestination}>{selectedTrip.destination}</Text>
              <Text style={styles.tripSummaryJastiper}>{isJastiper ? `Status trip: ${getStatusLabel(selectedTrip.status || '')}` : `Jastiper: ${selectedTrip.jastiper_name}`}</Text>
            </View>

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Peta check-in</Text>
                <Text style={styles.sectionCaption}>{checkins.length} titik lokasi tersimpan</Text>
              </View>
            </View>

            {isLoadingTracking ? (
              <View style={styles.stateCard}>
                <ActivityIndicator color="#5268B5" size="large" />
                <Text style={styles.stateText}>Memuat titik check-in...</Text>
              </View>
            ) : trackingError ? (
              <View style={styles.stateCard}>
                <Text style={styles.errorTitle}>Peta gagal dimuat</Text>
                <Text style={styles.stateText}>{trackingError}</Text>
                <Pressable style={styles.retryButton} onPress={() => void loadTracking(selectedTrip.trip_id)}>
                  <Text style={styles.retryText}>Coba lagi</Text>
                </Pressable>
              </View>
            ) : checkins.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Belum ada check-in</Text>
                <Text style={styles.emptyText}>
                  {isJastiper ? "Kamu belum melakukan check-in pada perjalanan ini. Peta akan tampil setelah check-in pertama berhasil disimpan." : "Jastiper belum membagikan titik check-in untuk perjalanan ini. Peta akan tampil setelah check-in pertama berhasil disimpan."}
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.mapWrap}>
                  <MapView
                    key={`map-${selectedTrip.trip_id}`}
                    style={styles.map}
                    initialRegion={mapRegion}
                    mapType="standard"
                    toolbarEnabled
                    zoomEnabled
                    scrollEnabled
                  >
                    {chronologicalCheckins.length > 1 && (
                      <Polyline
                        coordinates={chronologicalCheckins.map((item) => ({
                          latitude: Number(item.latitude),
                          longitude: Number(item.longitude),
                        }))}
                        strokeColor="#99ACFF"
                        strokeWidth={3}
                        lineDashPattern={[0]}
                      />
                    )}
                    {checkins.map((item, index) => (
                      <Marker
                        key={item.id}
                        coordinate={{ latitude: Number(item.latitude), longitude: Number(item.longitude) }}
                        title={`Check-in ${checkins.length - index}`}
                        description={item.location_name || 'Lokasi check-in'}
                        pinColor={Number(item.id) === selectedCheckinId ? '#99ACFF' : '#D18A43'}
                        onPress={() => setSelectedCheckinId(Number(item.id))}
                      />
                    ))}
                  </MapView>
                </View>

                {selectedCheckin && (
                  <View style={styles.detailCard}>
                    <View style={styles.detailHeader}>
                      <View style={styles.detailTitleWrap}>
                        <Text style={styles.detailTitle}>Detail check-in</Text>
                        <Text style={styles.detailDate}>{formatDateTime(selectedCheckin.checked_in_at)}</Text>
                      </View>
                      <View style={styles.pointBadge}>
                        <Text style={styles.pointBadgeText}>LOKASI</Text>
                      </View>
                    </View>
                    {selectedCheckin.selfie_photo ? (
                      <Image
                        source={{ uri: getPhotoUrl(selectedCheckin.selfie_photo) || undefined }}
                        style={styles.selfieImage}
                        resizeMode="cover"
                        onError={() => undefined}
                      />
                    ) : (
                      <View style={styles.noPhoto}>
                        <Text style={styles.noPhotoText}>Foto selfie tidak tersedia</Text>
                      </View>
                    )}
                    <Text style={styles.locationName}>{selectedCheckin.location_name || 'Lokasi GPS'}</Text>
                    <Text style={styles.coordinateText}>
                      {Number(selectedCheckin.latitude).toFixed(6)}, {Number(selectedCheckin.longitude).toFixed(6)}
                    </Text>
                    {selectedCheckin.notes ? <Text style={styles.notesText}>{selectedCheckin.notes}</Text> : null}
                  </View>
                )}

                <View style={styles.sectionHeader}>
                  <View>
                    <Text style={styles.sectionTitle}>Riwayat lokasi</Text>
                  </View>
                </View>
                <View style={styles.timeline}>
                  {checkins.map((item, index) => {
                    const active = Number(item.id) === selectedCheckinId;
                    return (
                      <Pressable
                        key={item.id}
                        style={[styles.timelineItem, active && styles.timelineItemActive]}
                        onPress={() => setSelectedCheckinId(Number(item.id))}
                      >
                        <View style={[styles.timelineNumber, active && styles.timelineNumberActive]}>
                          <Text style={[styles.timelineNumberText, active && styles.timelineNumberTextActive]}>
                            {checkins.length - index}
                          </Text>
                        </View>
                        <View style={styles.timelineTextWrap}>
                          <Text style={styles.timelineLocation} numberOfLines={2}>
                            {item.location_name || 'Lokasi GPS'}
                          </Text>
                          <Text style={styles.timelineDate}>{formatDateTime(item.checked_in_at)}</Text>
                        </View>
                        <Text style={styles.timelineArrow}>›</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 15, backgroundColor: '#F5F3EF' },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  headerText: { flex: 1, marginLeft: 12 },
  title: { color: '#252824', fontSize: 18, fontWeight: '900' },
  subtitle: { color: '#8A867E', fontSize: 9, marginTop: 3 },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EEF1FF', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#99ACFF' },
  liveText: { color: '#5268B5', fontSize: 8, fontWeight: '900' },
  content: { paddingHorizontal: 18, paddingBottom: 40, gap: 12 },
  infoCard: { backgroundColor: '#99ACFF', borderRadius: 16, padding: 17 },
  infoTitle: { color: '#26345A', fontSize: 15, fontWeight: '900' },
  infoText: { color: '#26345A', fontSize: 10, lineHeight: 16, marginTop: 6 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  sectionTextWrap: { flex: 1, paddingRight: 8 },
  sectionTitle: { color: '#292E29', fontSize: 13, fontWeight: '900' },
  sectionCaption: { color: '#969087', fontSize: 9, marginTop: 3 },
  refreshButton: { backgroundColor: '#FFFFFF', borderRadius: 9, paddingHorizontal: 11, paddingVertical: 8, borderWidth: 1, borderColor: '#E8E4DC' },
  refreshText: { color: '#5268B5', fontSize: 9, fontWeight: '800' },
  stateCard: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderRadius: 15, padding: 22, borderWidth: 1, borderColor: '#ECE8E1', gap: 8 },
  stateText: { color: '#858078', fontSize: 10, textAlign: 'center', lineHeight: 16 },
  errorTitle: { color: '#A35E49', fontSize: 12, fontWeight: '900' },
  retryButton: { backgroundColor: '#99ACFF', borderRadius: 9, paddingHorizontal: 13, paddingVertical: 9, marginTop: 5 },
  retryText: { color: '#26345A', fontSize: 9, fontWeight: '800' },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 15, padding: 18, borderWidth: 1, borderColor: '#ECE8E1' },
  emptyTitle: { color: '#303630', fontSize: 12, fontWeight: '900', textAlign: 'center' },
  emptyText: { color: '#858078', fontSize: 9, lineHeight: 15, textAlign: 'center', marginTop: 7 },
  tripChips: { gap: 9, paddingVertical: 2 },
  tripChip: { width: 180, backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E9E5DE', padding: 12 },
  tripChipActive: { borderColor: '#99ACFF', borderWidth: 2, backgroundColor: '#EEF1FF' },
  tripChipTitle: { color: '#303630', fontSize: 10, fontWeight: '900' },
  tripChipDestination: { color: '#89847D', fontSize: 9, marginTop: 5 },
  tripChipTitleActive: { color: '#5268B5' },
  tripSummary: { backgroundColor: '#FFFFFF', borderRadius: 13, padding: 14, borderWidth: 1, borderColor: '#EAE6DF' },
  tripSummaryName: { color: '#293029', fontSize: 12, fontWeight: '900' },
  tripSummaryDestination: { color: '#88837B', fontSize: 10, marginTop: 4 },
  tripSummaryJastiper: { color: '#5268B5', fontSize: 9, fontWeight: '700', marginTop: 7 },
  mapWrap: { height: 300, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: '#E6E2DA', backgroundColor: '#EEF1FF' },
  map: { flex: 1 },
  detailCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#EAE6DF', padding: 14, gap: 8 },
  detailHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailTitleWrap: { flex: 1 },
  detailTitle: { color: '#2B312B', fontSize: 12, fontWeight: '900' },
  detailDate: { color: '#8B867E', fontSize: 9, marginTop: 4 },
  pointBadge: { backgroundColor: '#EEF1FF', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  pointBadgeText: { color: '#5268B5', fontSize: 8, fontWeight: '900' },
  selfieImage: { width: '100%', height: 220, borderRadius: 11, backgroundColor: '#F1EFEA' },
  noPhoto: { height: 100, borderRadius: 11, backgroundColor: '#F5F3EF', alignItems: 'center', justifyContent: 'center' },
  noPhotoText: { color: '#8D887F', fontSize: 9 },
  locationName: { color: '#303630', fontSize: 11, fontWeight: '900' },
  coordinateText: { color: '#7E887F', fontSize: 9 },
  notesText: { color: '#696F68', fontSize: 10, lineHeight: 16, backgroundColor: '#F8F7F4', padding: 10, borderRadius: 9 },
  timeline: { gap: 8 },
  timelineItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#EAE6DF', padding: 11, gap: 10 },
  timelineItemActive: { borderColor: '#99ACFF', backgroundColor: '#EEF1FF' },
  timelineNumber: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#F0EEE9', alignItems: 'center', justifyContent: 'center' },
  timelineNumberActive: { backgroundColor: '#99ACFF' },
  timelineNumberText: { color: '#7C786F', fontSize: 9, fontWeight: '900' },
  timelineNumberTextActive: { color: '#26345A' },
  timelineTextWrap: { flex: 1 },
  timelineLocation: { color: '#303630', fontSize: 10, fontWeight: '800' },
  timelineDate: { color: '#8B867E', fontSize: 8, marginTop: 4 },
  timelineArrow: { color: '#A29D94', fontSize: 21 },
});
