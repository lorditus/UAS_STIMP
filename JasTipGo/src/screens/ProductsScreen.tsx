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
  View,
} from 'react-native';
import { AuthUser } from '../types/auth';
import { BasicApiResponse, Trip, TripDetail, TripProduct, TripStatus } from '../types/trip';
import { postApi } from '../services/api';
import { getImageUrl } from '../services/image';
import { formatRupiah } from '../utils/currency';

interface ProductsScreenProps {
  user: AuthUser;
  onBack: () => void;
  onAddProduct: (tripId: number) => void;
  onEditProduct: (tripId: number, productId: number) => void;
  onOpenTrips: () => void;
}

type ProductFilter = 'all' | 'active' | 'inactive';
type ManagedProduct = TripProduct & {
  trip_name: string;
  destination: string;
  trip_status: TripStatus;
};

const filters: Array<{ label: string; value: ProductFilter }> = [
  { label: 'Semua', value: 'all' },
  { label: 'Aktif', value: 'active' },
  { label: 'Nonaktif', value: 'inactive' },
];

export default function ProductsScreen({
  user,
  onBack,
  onAddProduct,
  onEditProduct,
  onOpenTrips,
}: ProductsScreenProps) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [products, setProducts] = useState<ManagedProduct[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<ProductFilter>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [busyProductId, setBusyProductId] = useState<number | null>(null);

  const loadProducts = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const tripResponse = await postApi<BasicApiResponse<Trip[]>>('get_trips.php', {
        jastiper_id: user.user_id,
      });

      if (tripResponse.result !== 'success') {
        throw new Error(tripResponse.message || tripResponse.Error || 'Daftar trip gagal dimuat.');
      }

      const tripList = tripResponse.data || [];
      setTrips(tripList);

      const detailResults = await Promise.all(
        tripList.map(async (trip) => {
          try {
            const response = await postApi<BasicApiResponse<TripDetail>>('get_trip_detail.php', {
              trip_id: trip.id,
            });
            if (response.result !== 'success' || !response.data) return null;
            return response.data;
          } catch (error) {
            console.warn(`Produk dari trip ${trip.id} tidak dapat dimuat:`, error);
            return null;
          }
        }),
      );

      const allProducts: ManagedProduct[] = [];
      detailResults.forEach((detail) => {
        if (!detail) return;
        (detail.products || []).forEach((product) => {
          allProducts.push({
            ...product,
            trip_name: detail.trip_name,
            destination: detail.destination,
            trip_status: detail.status,
          });
        });
      });

      setProducts(allProducts);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Gagal memuat produk.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user.user_id]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const visibleProducts = useMemo(() => {
    if (selectedFilter === 'active') return products.filter((product) => product.is_active === 1);
    if (selectedFilter === 'inactive') return products.filter((product) => product.is_active !== 1);
    return products;
  }, [products, selectedFilter]);

  const groupedProducts = useMemo(() => {
    return trips
      .map((trip) => ({
        trip,
        products: visibleProducts.filter((product) => product.trip_id === trip.id),
      }))
      .filter((group) => group.products.length > 0);
  }, [trips, visibleProducts]);

  const confirmDeleteProduct = (product: ManagedProduct) => {
    Alert.alert(
      'Hapus produk?',
      `${product.product_name} akan dihapus atau dinonaktifkan dari katalog.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => void deleteProduct(product),
        },
      ],
    );
  };

  const deleteProduct = async (product: ManagedProduct) => {
    if (busyProductId !== null) return;
    setBusyProductId(product.id);
    try {
      const response = await postApi<BasicApiResponse>('delete_product.php', {
        product_id: product.id,
      });
      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Produk gagal dihapus.');
      }
      Alert.alert('Berhasil', response.message || 'Produk berhasil dihapus.');
      await loadProducts(true);
    } catch (error) {
      Alert.alert('Tidak dapat menghapus produk', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setBusyProductId(null);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Produk Saya</Text>
        </View>
        <Pressable style={styles.tripButton} onPress={onOpenTrips}>
          <Text style={styles.tripButtonText}>Open Trip</Text>
        </Pressable>
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>TOTAL PRODUK</Text>
          <Text style={styles.summaryValue}>{products.length}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>PRODUK AKTIF</Text>
          <Text style={styles.summaryValue}>{products.filter((product) => product.is_active === 1).length}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>JUMLAH TRIP</Text>
          <Text style={styles.summaryValue}>{trips.length}</Text>
        </View>
      </View>

      <ScrollView
        horizontal
        style={styles.filterViewport}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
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
          <Text style={styles.stateText}>Memuat produk kamu...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Text style={styles.emptyTitle}>Produk belum dapat dimuat</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <Pressable style={styles.primaryButton} onPress={() => void loadProducts()}>
            <Text style={styles.primaryButtonText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void loadProducts(true)} />}
        >
          {groupedProducts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>{products.length === 0 ? 'Belum ada produk' : 'Produk tidak ditemukan'}</Text>
              <Text style={styles.emptyText}>
                {products.length === 0
                  ? 'Buat Open Trip terlebih dahulu, kemudian tambahkan produk ke dalam trip tersebut.'
                  : 'Tidak ada produk untuk filter yang dipilih.'}
              </Text>
              <Pressable style={styles.primaryButton} onPress={onOpenTrips}>
                <Text style={styles.primaryButtonText}>{trips.length === 0 ? 'Buat Open Trip' : 'Lihat Open Trip'}</Text>
              </Pressable>
            </View>
          ) : (
            groupedProducts.map(({ trip, products: tripProducts }) => {
              const canManage = trip.status !== 'completed' && trip.status !== 'cancelled';
              return (
                <View key={trip.id} style={styles.tripSection}>
                  <View style={styles.tripHeader}>
                    <View style={styles.tripTitleWrap}>
                      <Text style={styles.tripName}>{trip.trip_name}</Text>
                      <Text style={styles.destination}>{trip.destination}</Text>
                      <Text style={styles.tripMeta}>{tripProducts.length} produk pada trip ini</Text>
                    </View>
                    {canManage ? (
                      <Pressable style={styles.addButton} onPress={() => onAddProduct(trip.id)}>
                        <Text style={styles.addButtonText}>+ Produk</Text>
                      </Pressable>
                    ) : (
                      <Text style={styles.closedTag}>Trip selesai</Text>
                    )}
                  </View>

                  {tripProducts.map((product) => {
                    const imageUrl = getImageUrl(product.image);
                    const isBusy = busyProductId === product.id;
                    return (
                      <View key={product.id} style={styles.productCard}>
                        {imageUrl ? (
                          <Image source={{ uri: imageUrl }} style={styles.productImage} resizeMode="cover" />
                        ) : (
                          <View style={styles.productImagePlaceholder}>
                            <Text style={styles.placeholderText}>JG</Text>
                          </View>
                        )}
                        <View style={styles.productInfo}>
                          <View style={styles.productTitleRow}>
                            <Text style={styles.productName} numberOfLines={2}>{product.product_name}</Text>
                            <View style={[styles.productStatus, product.is_active === 1 ? styles.productActive : styles.productInactive]}>
                              <Text style={[styles.productStatusText, product.is_active === 1 ? styles.productActiveText : styles.productInactiveText]}>
                                {product.is_active === 1 ? 'Aktif' : 'Nonaktif'}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.productPrice}>{formatRupiah(product.price)}</Text>
                          <Text style={styles.productStock}>Stok: {product.stock}</Text>
                          <Text style={styles.categoryText} numberOfLines={1}>
                            {product.categories?.length
                              ? product.categories.map((category) => category.category_name).join(' • ')
                              : 'Belum ada kategori'}
                          </Text>
                          <View style={styles.actionRow}>
                            <Pressable
                              disabled={!canManage || isBusy}
                              onPress={() => onEditProduct(trip.id, product.id)}
                              style={[styles.editButton, (!canManage || isBusy) && styles.disabledButton]}
                            >
                              <Text style={styles.editButtonText}>Edit Produk</Text>
                            </Pressable>
                            <Pressable
                              disabled={isBusy}
                              onPress={() => confirmDeleteProduct(product)}
                              style={[styles.deleteButton, isBusy && styles.disabledButton]}
                            >
                              {isBusy ? <ActivityIndicator size="small" color="#A34F45" /> : <Text style={styles.deleteButtonText}>Hapus</Text>}
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 14, backgroundColor: '#F5F3EF' },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  headerText: { flex: 1, marginLeft: 11 },
  eyebrow: { color: '#8B958D', fontSize: 8, letterSpacing: 1.1, fontWeight: '900' },
  title: { color: '#252824', fontSize: 19, fontWeight: '900', marginTop: 2 },
  subtitle: { color: '#8A867E', fontSize: 9, marginTop: 3 },
  tripButton: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3E1DA', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 9 },
  tripButtonText: { color: '#5268B5', fontSize: 9, fontWeight: '900' },
  summaryRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, marginBottom: 11 },
  summaryCard: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECE9E3', borderRadius: 11, padding: 10 },
  summaryLabel: { color: '#98938A', fontSize: 7, fontWeight: '900', letterSpacing: 0.5 },
  summaryValue: { color: '#5268B5', fontSize: 17, fontWeight: '900', marginTop: 4 },
  filterViewport: { height: 43, flexGrow: 0, flexShrink: 0 },
  filterRow: { paddingHorizontal: 18, alignItems: 'center', gap: 7 },
  filterChip: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E4DD', borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8 },
  filterChipActive: { backgroundColor: '#99ACFF', borderColor: '#99ACFF' },
  filterText: { color: '#77736C', fontSize: 10, fontWeight: '700' },
  filterTextActive: { color: '#26345A' },
  listContent: { paddingHorizontal: 18, paddingTop: 9, paddingBottom: 35, gap: 12 },
  tripSection: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#EAE7E0', padding: 13, gap: 10 },
  tripHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 9, borderBottomWidth: 1, borderColor: '#F0EDE7' },
  tripTitleWrap: { flex: 1 },
  tripName: { color: '#293029', fontSize: 13, fontWeight: '900' },
  destination: { color: '#858078', fontSize: 9, marginTop: 3 },
  tripMeta: { color: '#A09A90', fontSize: 8, marginTop: 4 },
  addButton: { backgroundColor: '#99ACFF', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },
  addButtonText: { color: '#26345A', fontSize: 9, fontWeight: '900' },
  closedTag: { color: '#8A867E', fontSize: 8, fontWeight: '800', backgroundColor: '#F1F0EB', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 7 },
  productCard: { flexDirection: 'row', gap: 10, borderBottomWidth: 1, borderColor: '#F2EFE9', paddingBottom: 10 },
  productImage: { width: 88, height: 96, borderRadius: 10, backgroundColor: '#EEF1FF' },
  productImagePlaceholder: { width: 88, height: 96, borderRadius: 10, backgroundColor: '#EEF1FF', alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: '#87968C', fontSize: 15, fontWeight: '900' },
  productInfo: { flex: 1, minWidth: 0 },
  productTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  productName: { flex: 1, color: '#303630', fontSize: 11, lineHeight: 15, fontWeight: '900' },
  productStatus: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 4 },
  productActive: { backgroundColor: '#EEF1FF' },
  productInactive: { backgroundColor: '#F4ECE8' },
  productStatusText: { fontSize: 7, fontWeight: '900' },
  productActiveText: { color: '#5268B5' },
  productInactiveText: { color: '#956451' },
  productPrice: { color: '#5268B5', fontSize: 11, fontWeight: '900', marginTop: 5 },
  productStock: { color: '#858078', fontSize: 8, marginTop: 3 },
  categoryText: { color: '#7A8A7F', fontSize: 8, marginTop: 4 },
  actionRow: { flexDirection: 'row', gap: 7, marginTop: 8 },
  editButton: { backgroundColor: '#EEF1FF', borderRadius: 7, paddingHorizontal: 10, paddingVertical: 7 },
  editButtonText: { color: '#5268B5', fontSize: 8, fontWeight: '900' },
  deleteButton: { backgroundColor: '#F8EEEA', borderRadius: 7, paddingHorizontal: 12, minWidth: 50, alignItems: 'center', justifyContent: 'center' },
  deleteButtonText: { color: '#A34F45', fontSize: 8, fontWeight: '900' },
  disabledButton: { opacity: 0.45 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 },
  stateText: { color: '#8A867E', fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 8 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 23, alignItems: 'center', borderWidth: 1, borderColor: '#EAE7E0', marginTop: 12 },
  emptyTitle: { color: '#252824', fontSize: 14, fontWeight: '900' },
  emptyText: { color: '#8B867D', fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 7 },
  primaryButton: { backgroundColor: '#99ACFF', borderRadius: 9, paddingHorizontal: 15, paddingVertical: 10, marginTop: 13 },
  primaryButtonText: { color: '#26345A', fontSize: 9, fontWeight: '900' },
});
