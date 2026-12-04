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
import { BasicApiResponse, TripSummaryItem } from '../types/trip';
import { postApi } from '../services/api';
import { formatRupiah } from './TripsScreen';

interface TripSummaryScreenProps {
  user: AuthUser;
  tripId: number | null;
  onBack: () => void;
}

export default function TripSummaryScreen({ user, tripId, onBack }: TripSummaryScreenProps) {
  const [items, setItems] = useState<TripSummaryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadSummary = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const params = tripId !== null
        ? { trip_id: tripId }
        : { jastiper_id: user.user_id };
      const response = await postApi<BasicApiResponse<TripSummaryItem[]>>('get_trip_summary.php', params);
      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Ringkasan pesanan gagal dimuat.');
      }
      setItems(response.data || []);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat ringkasan.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [tripId, user.user_id]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const totalQty = items.reduce((sum, item) => sum + Number(item.total_qty_ordered || 0), 0);
  const totalRevenue = items.reduce((sum, item) => sum + Number(item.total_revenue || 0), 0);
  const totalBuyers = items.reduce((sum, item) => sum + Number(item.total_buyers || 0), 0);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Text style={styles.topTitle}>Ringkasan Pesanan</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#5268B5" />
          <Text style={styles.stateText}>Menghitung pesanan...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Text style={styles.errorTitle}>Ringkasan tidak dapat dimuat</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <Pressable style={styles.retryButton} onPress={() => void loadSummary()}>
            <Text style={styles.retryText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void loadSummary(true)} />}
          contentContainerStyle={styles.content}
        >
          <View style={styles.metricsRow}>
            <MetricCard label="Barang dipesan" value={String(totalQty)} />
            <MetricCard label="Jumlah pembeli" value={String(totalBuyers)} />
          </View>
          <View style={styles.revenueCard}>
            <Text style={styles.revenueLabel}>TOTAL NILAI PESANAN</Text>
            <Text style={styles.revenueValue}>{formatRupiah(totalRevenue)}</Text>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Rincian Barang</Text>
            <Text style={styles.sectionCaption}>{items.length} jenis barang dipesan</Text>
          </View>

          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Belum ada pesanan</Text>
              <Text style={styles.emptyText}>Data pesanan akan muncul di sini setelah penitip melakukan checkout.</Text>
            </View>
          ) : (
            items.map((item, index) => (
              <View key={`${item.trip_id}-${item.product_id}-${index}`} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <View style={styles.itemTitleWrap}>
                    <Text style={styles.itemName}>{item.product_name}</Text>
                    {!tripId && <Text style={styles.tripName}>{item.trip_name}</Text>}
                  </View>
                  <Text style={styles.qtyBadge}>{item.total_qty_ordered} pcs</Text>
                </View>
                <View style={styles.itemStats}>
                  <View>
                    <Text style={styles.statLabel}>Nilai pesanan</Text>
                    <Text style={styles.statValue}>{formatRupiah(item.total_revenue)}</Text>
                  </View>
                  <View>
                    <Text style={styles.statLabel}>Pembeli</Text>
                    <Text style={styles.statValue}>{item.total_buyers} orang</Text>
                  </View>
                </View>
                {item.buyers?.length > 0 && (
                  <View style={styles.buyersWrap}>
                    <Text style={styles.buyersTitle}>Daftar pembeli</Text>
                    {item.buyers.map((buyer, buyerIndex) => (
                      <View key={`${buyer.order_code}-${buyer.buyer_id}-${buyerIndex}`} style={styles.buyerRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.buyerName}>{buyer.buyer_name}</Text>
                          <Text style={styles.buyerOrder}>{buyer.order_code}</Text>
                        </View>
                        <View style={styles.buyerRight}>
                          <Text style={styles.buyerQty}>{buyer.quantity} pcs</Text>
                          <Text style={styles.buyerSubtotal}>{formatRupiah(buyer.subtotal)}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 17 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  topTitleWrap: { flex: 1, marginLeft: 12 },
  topTitle: { color: '#252824', fontSize: 18, fontWeight: '900' },
  topSubtitle: { color: '#918C83', fontSize: 10, marginTop: 3 },
  content: { paddingHorizontal: 18, paddingBottom: 38 },
  metricsRow: { flexDirection: 'row', gap: 10 },
  metricCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#EAE7E0', padding: 15 },
  metricValue: { color: '#5268B5', fontSize: 22, fontWeight: '900' },
  metricLabel: { color: '#918C83', fontSize: 9, marginTop: 4 },
  revenueCard: { backgroundColor: '#99ACFF', borderRadius: 15, padding: 17, marginTop: 10 },
  revenueLabel: { color: '#26345A', fontSize: 8, fontWeight: '800', letterSpacing: 1 },
  revenueValue: { color: '#26345A', fontSize: 23, fontWeight: '900', marginTop: 7 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 24, marginBottom: 11 },
  sectionTitle: { color: '#292E29', fontSize: 15, fontWeight: '900' },
  sectionCaption: { color: '#99948B', fontSize: 9 },
  itemCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#EAE7E0', padding: 15, marginBottom: 10 },
  itemHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  itemTitleWrap: { flex: 1 },
  itemName: { color: '#2B312B', fontSize: 13, fontWeight: '900' },
  tripName: { color: '#969087', fontSize: 9, marginTop: 4 },
  qtyBadge: { color: '#5268B5', backgroundColor: '#EEF1FF', fontSize: 9, fontWeight: '900', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8, overflow: 'hidden' },
  itemStats: { flexDirection: 'row', gap: 30, borderTopWidth: 1, borderColor: '#F0EDE7', paddingTop: 11, marginTop: 12 },
  statLabel: { color: '#A19B92', fontSize: 8 },
  statValue: { color: '#414840', fontSize: 10, fontWeight: '800', marginTop: 4 },
  buyersWrap: { marginTop: 13, paddingTop: 11, borderTopWidth: 1, borderColor: '#F0EDE7' },
  buyersTitle: { color: '#626960', fontSize: 9, fontWeight: '900', marginBottom: 5 },
  buyerRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: '#F6F4F0' },
  buyerName: { color: '#424840', fontSize: 10, fontWeight: '800' },
  buyerOrder: { color: '#A19B92', fontSize: 8, marginTop: 3 },
  buyerRight: { alignItems: 'flex-end' },
  buyerQty: { color: '#5268B5', fontSize: 9, fontWeight: '800' },
  buyerSubtotal: { color: '#686F67', fontSize: 8, marginTop: 3 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#EAE7E0', padding: 22, alignItems: 'center' },
  emptyTitle: { color: '#252824', fontSize: 14, fontWeight: '900' },
  emptyText: { color: '#8B867D', textAlign: 'center', fontSize: 10, lineHeight: 16, marginTop: 6 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  stateText: { color: '#858078', fontSize: 11, textAlign: 'center', marginTop: 8, lineHeight: 16 },
  errorTitle: { color: '#343A34', fontSize: 15, fontWeight: '800' },
  retryButton: { backgroundColor: '#99ACFF', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 9, marginTop: 15 },
  retryText: { color: '#26345A', fontSize: 10, fontWeight: '800' },
});
