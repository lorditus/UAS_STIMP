import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AuthUser } from '../types/auth';
import { BasicApiResponse, TripDetail, TripStatus } from '../types/trip';
import { postApi } from '../services/api';
import { getImageUrl } from '../services/image';
import { formatDate, formatRupiah, StatusBadge } from './TripsScreen';

interface TripDetailScreenProps {
  user: AuthUser;
  tripId: number;
  onBack: () => void;
  onEditTrip: (tripId: number) => void;
  onAddProduct: (tripId: number) => void;
  onEditProduct: (tripId: number, productId: number) => void;
  onOpenSummary: (tripId: number) => void;
}

const statusOptions: Array<{ value: TripStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Aktif' },
  { value: 'departed', label: 'Berangkat' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
];

export default function TripDetailScreen({
  user,
  tripId,
  onBack,
  onEditTrip,
  onAddProduct,
  onEditProduct,
  onOpenSummary,
}: TripDetailScreenProps) {
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const loadTrip = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await postApi<BasicApiResponse<TripDetail>>('get_trip_detail.php', {
        trip_id: tripId,
      });
      if (response.result !== 'success' || !response.data) {
        throw new Error(response.message || 'Detail trip tidak ditemukan.');
      }
      setTrip(response.data);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Gagal memuat detail trip.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [tripId]);

  useEffect(() => {
    void loadTrip();
  }, [loadTrip]);

  const updateStatus = async (status: TripStatus) => {
    if (!trip || isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    try {
      const response = await postApi<BasicApiResponse>('update_trip.php', {
        trip_id: trip.id,
        status,
      });
      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Status trip gagal diperbarui.');
      }
      await loadTrip(true);
      Alert.alert('Berhasil', response.message || 'Status trip diperbarui.');
    } catch (error) {
      Alert.alert('Gagal memperbarui status', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const confirmDeleteTrip = () => {
    Alert.alert(
      'Hapus Open Trip?',
      'Trip akan dihapus dari sistem. Trip yang sudah memiliki transaksi tidak dapat dihapus.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: () => void deleteTrip() },
      ],
    );
  };

  const deleteTrip = async () => {
    try {
      const response = await postApi<BasicApiResponse>('delete_trip.php', { trip_id: tripId });
      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Trip gagal dihapus.');
      }
      Alert.alert('Berhasil', response.message || 'Trip berhasil dihapus.', [
        { text: 'OK', onPress: onBack },
      ]);
    } catch (error) {
      Alert.alert('Tidak dapat menghapus trip', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    }
  };

  const confirmDeleteProduct = (productId: number, productName: string) => {
    Alert.alert('Hapus barang?', `${productName} akan dihapus atau dinonaktifkan dari katalog.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => void deleteProduct(productId),
      },
    ]);
  };

  const deleteProduct = async (productId: number) => {
    try {
      const response = await postApi<BasicApiResponse>('delete_product.php', { product_id: productId });
      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Barang gagal dihapus.');
      }
      Alert.alert('Berhasil', response.message || 'Barang berhasil dihapus.');
      await loadTrip(true);
    } catch (error) {
      Alert.alert('Gagal menghapus barang', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#5268B5" />
        <Text style={styles.stateText}>Memuat detail Open Trip...</Text>
      </View>
    );
  }

  if (!trip) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.errorTitle}>Trip tidak dapat dibuka</Text>
        <Text style={styles.stateText}>{errorMessage || 'Silakan coba lagi.'}</Text>
        <Pressable style={styles.primaryButton} onPress={onBack}>
          <Text style={styles.primaryButtonText}>Kembali ke daftar trip</Text>
        </Pressable>
        <Pressable style={styles.retryButton} onPress={() => void loadTrip()}>
          <Text style={styles.retryText}>Coba lagi</Text>
        </Pressable>
      </View>
    );
  }

  const canManageProducts = trip.status !== 'completed' && trip.status !== 'cancelled';
  const activeProducts = trip.products.filter((product) => product.is_active === 1);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Text style={styles.topTitle}>Detail Open Trip</Text>
          <Text style={styles.topSubtitle}>Trip #{trip.id}</Text>
        </View>
        <Pressable style={styles.editButton} onPress={() => onEditTrip(trip.id)}>
          <Text style={styles.editButtonText}>Edit</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void loadTrip(true)} />}
        contentContainerStyle={styles.content}
      >
        <View style={styles.tripCard}>
          <View style={styles.tripHeader}>
            <View style={styles.tripTitleWrap}>
              <Text style={styles.tripName}>{trip.trip_name}</Text>
              <Text style={styles.destination}>{trip.destination}</Text>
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
          <Text style={styles.description}>{trip.description?.trim() || 'Belum ada deskripsi perjalanan.'}</Text>
          <Text style={styles.ownerText}>Jastiper: {trip.jastiper_name || user.name}</Text>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Status Perjalanan</Text>
            <Text style={styles.sectionCaption}>Perbarui sesuai kondisi trip</Text>
          </View>
        </View>
        <View style={styles.statusCard}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statusViewport} contentContainerStyle={styles.statusOptions}>
            {statusOptions.map((option) => (
              <Pressable
                key={option.value}
                disabled={isUpdatingStatus || trip.status === option.value}
                onPress={() => void updateStatus(option.value)}
                style={[styles.statusOption, trip.status === option.value && styles.statusOptionActive]}
              >
                <Text style={[styles.statusOptionText, trip.status === option.value && styles.statusOptionTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          {isUpdatingStatus && <ActivityIndicator color="#5268B5" style={{ marginTop: 10 }} />}
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Barang dalam Trip</Text>
            <Text style={styles.sectionCaption}>{activeProducts.length} barang aktif dalam katalog</Text>
          </View>
          {canManageProducts && (
            <Pressable style={styles.smallAddButton} onPress={() => onAddProduct(trip.id)}>
              <Text style={styles.smallAddText}>+ Barang</Text>
            </Pressable>
          )}
        </View>

        {trip.products.length === 0 ? (
          <View style={styles.emptyProductCard}>
            <Text style={styles.emptyTitle}>Belum ada barang</Text>
            <Text style={styles.emptyText}>Tambahkan barang yang akan dibeli selama perjalanan.</Text>
            {canManageProducts && (
              <Pressable style={styles.primaryButton} onPress={() => onAddProduct(trip.id)}>
                <Text style={styles.primaryButtonText}>Tambah Barang</Text>
              </Pressable>
            )}
          </View>
        ) : (
          trip.products.map((product) => {
            const imageUrl = getImageUrl(product.image);
            return (
              <View key={product.id} style={styles.productCard}>
                {imageUrl ? (
                  <Image source={{ uri: imageUrl }} style={styles.productImage} />
                ) : (
                  <View style={styles.productImagePlaceholder}><Text style={styles.placeholderText}>JG</Text></View>
                )}
                <View style={styles.productInfo}>
                  <View style={styles.productTitleRow}>
                    <Text style={styles.productName} numberOfLines={2}>{product.product_name}</Text>
                    {product.is_active !== 1 && <Text style={styles.inactiveTag}>Nonaktif</Text>}
                  </View>
                  <Text style={styles.productPrice}>{formatRupiah(product.price)}</Text>
                  <Text style={styles.productStock}>Stok: {product.stock}</Text>
                  <Text style={styles.categoryText} numberOfLines={2}>
                    {product.categories?.length ? product.categories.map((category) => category.category_name).join(' • ') : 'Belum ada kategori'}
                  </Text>
                  <View style={styles.productActions}>
                    <Pressable onPress={() => onEditProduct(trip.id, product.id)} style={styles.productActionButton}>
                      <Text style={styles.productActionText}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => confirmDeleteProduct(product.id, product.product_name)} style={[styles.productActionButton, styles.deleteProductButton]}>
                      <Text style={styles.deleteProductText}>Hapus</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={styles.summaryCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle}>Ringkasan Pesanan</Text>
            <Text style={styles.summaryDescription}>Lihat jumlah barang yang sudah dipesan dan data pembelinya.</Text>
          </View>
          <Pressable style={styles.summaryButton} onPress={() => onOpenSummary(trip.id)}>
            <Text style={styles.summaryButtonText}>Lihat</Text>
          </Pressable>
        </View>

        <Pressable style={styles.deleteTripButton} onPress={confirmDeleteTrip}>
          <Text style={styles.deleteTripText}>Hapus Open Trip</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 15 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  topTitleWrap: { flex: 1, marginLeft: 12 },
  topTitle: { color: '#252824', fontSize: 18, fontWeight: '900' },
  topSubtitle: { color: '#918C83', fontSize: 10, marginTop: 3 },
  editButton: { backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E4E0D8', paddingHorizontal: 14, paddingVertical: 9 },
  editButtonText: { color: '#5268B5', fontSize: 10, fontWeight: '900' },
  content: { paddingHorizontal: 18, paddingBottom: 40, gap: 12 },
  tripCard: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 17, borderWidth: 1, borderColor: '#EAE7E0' },
  tripHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  tripTitleWrap: { flex: 1 },
  tripName: { color: '#242A25', fontSize: 17, fontWeight: '900' },
  destination: { color: '#858078', fontSize: 11, marginTop: 4 },
  dateRow: { flexDirection: 'row', alignItems: 'center', marginTop: 17, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#F0EDE7' },
  dateBlock: { flex: 1 },
  dateLabel: { color: '#AAA49A', fontSize: 8, fontWeight: '800', letterSpacing: 0.8 },
  dateValue: { color: '#373C37', fontSize: 11, fontWeight: '700', marginTop: 5 },
  dateDivider: { width: 1, height: 28, backgroundColor: '#EAE6DF', marginHorizontal: 12 },
  description: { color: '#656B63', fontSize: 11, lineHeight: 17, marginTop: 13 },
  ownerText: { color: '#A19B92', fontSize: 9, marginTop: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  sectionTitle: { color: '#292E29', fontSize: 15, fontWeight: '900' },
  sectionCaption: { color: '#99948B', fontSize: 9, marginTop: 3 },
  statusCard: { backgroundColor: '#FFFFFF', borderRadius: 15, padding: 13, borderWidth: 1, borderColor: '#EAE7E0' },
  statusViewport: { height: 41, flexGrow: 0, flexShrink: 0 },
  statusOptions: { alignItems: 'center', gap: 7, paddingRight: 3 },
  statusOption: { backgroundColor: '#F8F7F4', borderWidth: 1, borderColor: '#E7E3DC', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8 },
  statusOptionActive: { backgroundColor: '#99ACFF', borderColor: '#99ACFF' },
  statusOptionText: { color: '#77736C', fontSize: 9, fontWeight: '700' },
  statusOptionTextActive: { color: '#26345A' },
  smallAddButton: { backgroundColor: '#99ACFF', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8 },
  smallAddText: { color: '#26345A', fontSize: 9, fontWeight: '900' },
  emptyProductCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EAE7E0', borderRadius: 15, padding: 19, alignItems: 'center' },
  emptyTitle: { color: '#252824', fontSize: 14, fontWeight: '900' },
  emptyText: { color: '#8A867E', fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 6, marginBottom: 12 },
  primaryButton: { backgroundColor: '#99ACFF', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 9, marginTop: 12 },
  primaryButtonText: { color: '#26345A', fontSize: 10, fontWeight: '800' },
  productCard: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#EAE7E0', padding: 10, gap: 11 },
  productImage: { width: 88, height: 102, borderRadius: 10, backgroundColor: '#EFEDE7' },
  productImagePlaceholder: { width: 88, height: 102, borderRadius: 10, backgroundColor: '#EEF1FF', alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: '#5268B5', fontSize: 18, fontWeight: '900' },
  productInfo: { flex: 1 },
  productTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  productName: { color: '#2C332D', fontSize: 12, fontWeight: '900', flex: 1 },
  inactiveTag: { color: '#A66B4D', fontSize: 8, fontWeight: '800' },
  productPrice: { color: '#5268B5', fontSize: 11, fontWeight: '900', marginTop: 5 },
  productStock: { color: '#858078', fontSize: 9, marginTop: 3 },
  categoryText: { color: '#969087', fontSize: 8, marginTop: 4 },
  productActions: { flexDirection: 'row', gap: 7, marginTop: 9 },
  productActionButton: { borderRadius: 7, paddingHorizontal: 11, paddingVertical: 6, backgroundColor: '#EEF1FF' },
  productActionText: { color: '#5268B5', fontSize: 9, fontWeight: '800' },
  deleteProductButton: { backgroundColor: '#F8EEEA' },
  deleteProductText: { color: '#A35E49', fontSize: 9, fontWeight: '800' },
  summaryCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#EEF1FF', borderRadius: 14, padding: 15, marginTop: 5 },
  summaryTitle: { color: '#5268B5', fontSize: 12, fontWeight: '900' },
  summaryDescription: { color: '#6B8073', fontSize: 9, lineHeight: 14, marginTop: 4 },
  summaryButton: { backgroundColor: '#99ACFF', borderRadius: 9, paddingHorizontal: 13, paddingVertical: 9 },
  summaryButtonText: { color: '#26345A', fontSize: 9, fontWeight: '800' },
  deleteTripButton: { borderWidth: 1, borderColor: '#E7CFC7', backgroundColor: '#FFF9F7', borderRadius: 11, alignItems: 'center', paddingVertical: 12, marginTop: 6 },
  deleteTripText: { color: '#A35E49', fontSize: 10, fontWeight: '900' },
  centerState: { flex: 1, backgroundColor: '#F5F3EF', alignItems: 'center', justifyContent: 'center', padding: 24 },
  stateText: { color: '#858078', fontSize: 11, textAlign: 'center', marginTop: 8, lineHeight: 16 },
  errorTitle: { color: '#343A34', fontSize: 15, fontWeight: '800' },
  retryButton: { marginTop: 10, padding: 9 },
  retryText: { color: '#5268B5', fontSize: 10, fontWeight: '800' },
});
