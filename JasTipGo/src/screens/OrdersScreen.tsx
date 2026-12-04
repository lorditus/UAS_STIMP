import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AuthUser, UserRole } from '../types/auth';
import {
  CustomerOrder,
  OrderListResponse,
  OrderStatus,
  OrderStatusResponse,
  WalletBalanceResponse,
} from '../types/order';
import { postApi } from '../services/api';
import { formatRupiah } from './TripsScreen';
import ReviewFormScreen from './ReviewFormScreen';

interface OrdersScreenProps {
  user: AuthUser;
  role: UserRole;
  onBack: () => void;
  onBalanceChange: (balance: number) => Promise<void> | void;
}

type OrderFilter = 'all' | OrderStatus;

const filters: Array<{ label: string; value: OrderFilter }> = [
  { label: 'Semua', value: 'all' },
  { label: 'Menunggu', value: 'pending' },
  { label: 'Diproses', value: 'processing' },
  { label: 'Selesai', value: 'completed' },
  { label: 'Dibatalkan', value: 'cancelled' },
];

export default function OrdersScreen({ user, role, onBack, onBalanceChange }: OrdersScreenProps) {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<OrderFilter>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [reviewingOrder, setReviewingOrder] = useState<CustomerOrder | null>(null);

  const isJastiper = role === 'jastiper';

  const loadOrders = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const params: Record<string, string | number> = isJastiper
        ? { jastiper_id: user.user_id }
        : { buyer_id: user.user_id };
      const result = await postApi<OrderListResponse>('get_orders.php', params);
      if (result.result !== 'success') {
        throw new Error(result.message || result.Error || 'Daftar pesanan gagal dimuat.');
      }
      setOrders(result.data || []);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat pesanan.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [isJastiper, user.user_id]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const visibleOrders = useMemo(
    () => selectedFilter === 'all'
      ? orders
      : orders.filter((order) => order.status === selectedFilter),
    [orders, selectedFilter],
  );

  const updateStatus = async (order: CustomerOrder, status: OrderStatus) => {
    if (!isJastiper) return;
    setBusyOrderId(order.id);

    try {
      const result = await postApi<OrderStatusResponse>('update_order_status.php', {
        order_id: order.id,
        status,
      });
      if (result.result !== 'success') {
        throw new Error(result.message || result.Error || 'Status pesanan gagal diperbarui.');
      }

      if (status === 'completed') {
        // Endpoint backend memindahkan saldo tertahan ke wallet Jastiper saat pesanan selesai.
        const wallet = await postApi<WalletBalanceResponse>('get_wallet_history.php', {
          user_id: user.user_id,
        });
        if (wallet.result === 'success') {
          await onBalanceChange(Number(wallet.balance || 0));
        }
      }

      Alert.alert('Status pesanan diperbarui', result.message || `Pesanan ${order.order_code} berhasil diperbarui.`);
      await loadOrders(true);
    } catch (error) {
      Alert.alert('Gagal memperbarui pesanan', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const confirmStatus = (order: CustomerOrder, status: OrderStatus) => {
    const title = status === 'processing'
      ? 'Mulai proses pesanan?'
      : status === 'completed'
        ? 'Selesaikan pesanan?'
        : 'Batalkan pesanan?';
    let message = '';
    if (status === 'processing') {
      message = 'Status pesanan akan berubah menjadi Diproses.';
    } else if (status === 'completed') {
      message = `Pesanan akan ditandai selesai. Saldo sebesar ${formatRupiah(order.total_amount)} akan diteruskan ke wallet Jastiper.`;
    } else {
      message = 'Pesanan akan dibatalkan. Stok akan dikembalikan dan saldo pembeli direfund oleh backend.';
    }

    Alert.alert(title, message, [
      { text: 'Kembali', style: 'cancel' },
      {
        text: status === 'cancelled' ? 'Batalkan Pesanan' : 'Ya, lanjutkan',
        style: status === 'cancelled' ? 'destructive' : 'default',
        onPress: () => void updateStatus(order, status),
      },
    ]);
  };

  if (reviewingOrder && !isJastiper) {
    return (
      <ReviewFormScreen
        user={user}
        order={reviewingOrder}
        onBack={() => setReviewingOrder(null)}
        onSubmitted={async () => {
          setReviewingOrder(null);
          await loadOrders(true);
        }}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Text style={styles.topTitle}>{isJastiper ? 'Pesanan Masuk' : 'Pesanan Saya'}</Text>
        </View>
        <Pressable style={styles.refreshButton} onPress={() => void loadOrders()}>
          <Text style={styles.refreshText}>Muat ulang</Text>
        </Pressable>
      </View>

      <ScrollView horizontal style={styles.filterViewport} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {filters.map((filter) => (
          <Pressable
            key={filter.value}
            onPress={() => setSelectedFilter(filter.value)}
            style={[styles.filterChip, selectedFilter === filter.value && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, selectedFilter === filter.value && styles.filterTextActive]}>
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#5268B5" />
          <Text style={styles.stateText}>Memuat data pesanan...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Text style={styles.errorTitle}>Pesanan tidak dapat dimuat</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <Pressable style={styles.primaryButton} onPress={() => void loadOrders()}>
            <Text style={styles.primaryButtonText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void loadOrders(true)} />}
          contentContainerStyle={styles.listContent}
        >
          {visibleOrders.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Belum ada pesanan</Text>
              <Text style={styles.emptyText}>
                {isJastiper
                  ? 'Pesanan dari penitip akan muncul setelah mereka melakukan checkout.'
                  : 'Pesanan yang kamu checkout akan tampil di sini.'}
              </Text>
            </View>
          ) : (
            visibleOrders.map((order) => {
              const busy = busyOrderId === order.id;
              return (
                <View key={order.id} style={styles.orderCard}>
                  <View style={styles.orderHeader}>
                    <View style={styles.orderHeaderText}>
                      <Text style={styles.orderCode}>{order.order_code}</Text>
                      <Text style={styles.orderDate}>{formatDateTime(order.checked_out_at)}</Text>
                    </View>
                    <OrderStatusBadge status={order.status} />
                  </View>

                  <View style={styles.tripInfo}>
                    <Text style={styles.tripName}>{order.trip_name}</Text>
                    <Text style={styles.destination}>{order.destination}</Text>
                  </View>

                  <View style={styles.personRow}>
                    <Text style={styles.personLabel}>{isJastiper ? 'PENITIP' : 'JASTIPER'}</Text>
                    <Text style={styles.personName}>{isJastiper ? order.buyer_name : order.jastiper_name}</Text>
                  </View>

                  <View style={styles.itemList}>
                    {order.items.map((item) => (
                      <View key={item.id} style={styles.itemRow}>
                        <View style={styles.itemNameWrap}>
                          <Text style={styles.itemName}>{item.product_name}</Text>
                          <Text style={styles.itemQty}>{item.quantity} × {formatRupiah(item.price)}</Text>
                        </View>
                        <Text style={styles.itemSubtotal}>{formatRupiah(item.subtotal)}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.totalRow}>
                    <View>
                      <Text style={styles.totalLabel}>TOTAL PEMBAYARAN</Text>
                      <Text style={styles.paymentNote}>{paymentStatusLabel(order.payment_status)}</Text>
                    </View>
                    <Text style={styles.totalValue}>{formatRupiah(order.total_amount)}</Text>
                  </View>

                  {isJastiper && order.status !== 'completed' && order.status !== 'cancelled' ? (
                    <View style={styles.actionArea}>
                      {order.status === 'pending' ? (
                        <Pressable
                          disabled={busy}
                          onPress={() => confirmStatus(order, 'processing')}
                          style={[styles.processButton, busy && styles.disabledButton]}
                        >
                          <Text style={styles.processButtonText}>Mulai Proses</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          disabled={busy}
                          onPress={() => confirmStatus(order, 'completed')}
                          style={[styles.completeButton, busy && styles.disabledButton]}
                        >
                          {busy ? <ActivityIndicator color="#26345A" /> : <Text style={styles.completeButtonText}>Selesaikan Pesanan</Text>}
                        </Pressable>
                      )}
                      <Pressable
                        disabled={busy}
                        onPress={() => confirmStatus(order, 'cancelled')}
                        style={[styles.cancelButton, busy && styles.disabledButton]}
                      >
                        <Text style={styles.cancelButtonText}>Batalkan</Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {order.status === 'completed' ? (
                    <View style={styles.completedSection}>
                      <View style={styles.completedNote}>
                        <Text style={styles.completedNoteText}>Pesanan selesai. Pembayaran sudah diteruskan ke Jastiper.</Text>
                      </View>
                      {!isJastiper ? (
                        order.has_reviewed ? (
                          <View style={styles.reviewedBadge}>
                            <Text style={styles.reviewedBadgeText}>✓ Ulasan sudah dikirim</Text>
                          </View>
                        ) : (
                          <Pressable
                            onPress={() => setReviewingOrder(order)}
                            style={styles.reviewButton}
                          >
                            <Text style={styles.reviewButtonText}>★  Beri Ulasan</Text>
                          </Pressable>
                        )
                      ) : null}
                    </View>
                  ) : null}
                  {order.status === 'cancelled' ? (
                    <View style={styles.cancelledNote}>
                      <Text style={styles.cancelledNoteText}>Pesanan dibatalkan dan status pembayaran: {paymentStatusLabel(order.payment_status)}.</Text>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const labels: Record<OrderStatus, string> = {
    pending: 'Menunggu',
    processing: 'Diproses',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
  };
  const badgeStyle = status === 'completed'
    ? styles.statusCompleted
    : status === 'cancelled'
      ? styles.statusCancelled
      : status === 'processing'
        ? styles.statusProcessing
        : styles.statusPending;
  return (
    <View style={[styles.statusBadge, badgeStyle]}>
      <Text style={styles.statusBadgeText}>{labels[status]}</Text>
    </View>
  );
}

function paymentStatusLabel(status: CustomerOrder['payment_status']) {
  if (status === 'released') return 'Pembayaran diteruskan';
  if (status === 'refunded') return 'Saldo dikembalikan';
  return 'Pembayaran ditahan';
}

function formatDateTime(value: string) {
  if (!value) return '-';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 15 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  topTitleWrap: { flex: 1, marginLeft: 12 },
  topTitle: { color: '#252824', fontSize: 18, fontWeight: '900' },
  topSubtitle: { color: '#8A867E', fontSize: 10, marginTop: 3 },
  refreshButton: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E1D9', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8 },
  refreshText: { color: '#5268B5', fontSize: 9, fontWeight: '800' },
  filterViewport: { height: 44, flexGrow: 0, flexShrink: 0 },
  filterRow: { paddingHorizontal: 18, alignItems: 'center', gap: 7 },
  filterChip: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E4DD', borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8 },
  filterChipActive: { backgroundColor: '#99ACFF', borderColor: '#99ACFF' },
  filterText: { color: '#77736C', fontSize: 10, fontWeight: '700' },
  filterTextActive: { color: '#26345A' },
  listContent: { paddingHorizontal: 18, paddingBottom: 38, gap: 11 },
  orderCard: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#EAE7E0', padding: 15 },
  orderHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  orderHeaderText: { flex: 1 },
  orderCode: { color: '#252B26', fontSize: 13, fontWeight: '900' },
  orderDate: { color: '#989289', fontSize: 9, marginTop: 4 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  statusPending: { backgroundColor: '#F8F1E4' },
  statusProcessing: { backgroundColor: '#EAF0F8' },
  statusCompleted: { backgroundColor: '#EEF1FF' },
  statusCancelled: { backgroundColor: '#F8ECEA' },
  statusBadgeText: { color: '#5D604E', fontSize: 9, fontWeight: '900' },
  tripInfo: { marginTop: 13 },
  tripName: { color: '#3F4B42', fontSize: 11, fontWeight: '900' },
  destination: { color: '#9B958C', fontSize: 9, marginTop: 3 },
  personRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 11, paddingVertical: 9, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#F0EDE7' },
  personLabel: { color: '#A39D93', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  personName: { color: '#444B43', fontSize: 9, fontWeight: '800', flexShrink: 1 },
  itemList: { paddingTop: 4 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderColor: '#F5F2ED' },
  itemNameWrap: { flex: 1 },
  itemName: { color: '#444A43', fontSize: 10, fontWeight: '800' },
  itemQty: { color: '#989289', fontSize: 8, marginTop: 3 },
  itemSubtotal: { color: '#4D5D50', fontSize: 9, fontWeight: '800' },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12 },
  totalLabel: { color: '#8F8A80', fontSize: 8, fontWeight: '900', letterSpacing: 0.7 },
  paymentNote: { color: '#A29C92', fontSize: 8, marginTop: 4 },
  totalValue: { color: '#5268B5', fontSize: 15, fontWeight: '900' },
  actionArea: { flexDirection: 'row', gap: 8, marginTop: 14 },
  processButton: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#99ACFF', borderRadius: 9, paddingVertical: 11 },
  processButtonText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
  completeButton: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#99ACFF', borderRadius: 9, paddingVertical: 11 },
  completeButtonText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
  cancelButton: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D8B7B1', borderRadius: 9, paddingHorizontal: 13, paddingVertical: 10 },
  cancelButtonText: { color: '#9A4F45', fontSize: 10, fontWeight: '900' },
  disabledButton: { opacity: 0.5 },
  completedSection: { marginTop: 12, gap: 9 },
  completedNote: { backgroundColor: '#EEF1FF', borderRadius: 9, padding: 10 },
  completedNoteText: { color: '#5268B5', fontSize: 9, lineHeight: 14 },
  reviewButton: { backgroundColor: '#99ACFF', borderRadius: 9, alignItems: 'center', paddingVertical: 11 },
  reviewButtonText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
  reviewedBadge: { backgroundColor: '#F0F1F7', borderRadius: 9, paddingVertical: 10, alignItems: 'center' },
  reviewedBadgeText: { color: '#70778B', fontSize: 9, fontWeight: '800' },
  cancelledNote: { backgroundColor: '#FAF0EE', borderRadius: 9, padding: 10, marginTop: 12 },
  cancelledNoteText: { color: '#925A52', fontSize: 9, lineHeight: 14 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#EAE7E0', padding: 24, alignItems: 'center', marginTop: 12 },
  emptyTitle: { color: '#252824', fontSize: 15, fontWeight: '900' },
  emptyText: { color: '#8B867D', fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 7 },
  primaryButton: { backgroundColor: '#99ACFF', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11, marginTop: 14 },
  primaryButtonText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 },
  stateText: { color: '#858078', fontSize: 11, textAlign: 'center', lineHeight: 17, marginTop: 8 },
  errorTitle: { color: '#343A34', fontSize: 15, fontWeight: '900' },
});
