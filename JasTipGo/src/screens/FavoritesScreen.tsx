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
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AuthUser } from '../types/auth';
import { ApiListResponse, CatalogProduct, FavoriteResponse } from '../types/catalog';
import { postApi } from '../services/api';
import { getImageUrl } from '../services/image';
import { formatRupiah } from '../utils/currency';

interface FavoriteApiProduct {
  favorite_id?: number | string;
  id: number | string;
  trip_id: number | string;
  product_name: string;
  description?: string | null;
  price: number | string;
  stock: number | string;
  image?: string | null;
  is_active?: number | string;
  trip_name?: string | null;
  destination?: string | null;
  trip_status?: string | null;
  departure_date?: string | null;
  return_date?: string | null;
  jastiper_id?: number | string;
  jastiper_name?: string | null;
  is_favorite?: boolean | number | string;
}

interface FavoritesScreenProps {
  user: AuthUser;
  onBack: () => void;
  onSelectProduct: (product: CatalogProduct) => void;
}

function mapFavoriteProduct(item: FavoriteApiProduct): CatalogProduct {
  return {
    id: Number(item.id),
    trip_id: Number(item.trip_id) || 0,
    product_name: String(item.product_name || 'Produk'),
    description: item.description == null ? null : String(item.description),
    price: Number(item.price) || 0,
    stock: Math.max(0, Number(item.stock) || 0),
    image: item.image == null ? null : String(item.image),
    is_active: Number(item.is_active) || 0,
    trip_name: String(item.trip_name || '-'),
    destination: String(item.destination || '-'),
    departure_date: item.departure_date ? String(item.departure_date) : undefined,
    return_date: item.return_date ? String(item.return_date) : undefined,
    trip_status: String(item.trip_status || 'active'),
    jastiper_id: Number(item.jastiper_id) || 0,
    jastiper_name: String(item.jastiper_name || 'Jastiper'),
    categories: [],
    is_favorite: true,
  };
}

export default function FavoritesScreen({
  user,
  onBack,
  onSelectProduct,
}: FavoritesScreenProps) {
  const [items, setItems] = useState<FavoriteApiProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyProductId, setBusyProductId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const loadFavorites = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await postApi<ApiListResponse<FavoriteApiProduct[]>>(
        'get_favorites.php',
        { user_id: Number(user.user_id) },
      );

      if (response.result !== 'success') {
        throw new Error(response.message || 'Daftar favorit gagal dimuat.');
      }

      setItems(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat favorit.',
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user.user_id]);

  useEffect(() => {
    void loadFavorites();
  }, [loadFavorites]);

  const removeFavorite = async (product: FavoriteApiProduct) => {
    const productId = Number(product.id);
    const userId = Number(user.user_id);

    if (!Number.isInteger(productId) || productId <= 0 ||
        !Number.isInteger(userId) || userId <= 0) {
      Alert.alert('Favorit', 'Data barang atau akun tidak valid.');
      return;
    }
    if (busyProductId !== null) return;

    setBusyProductId(productId);
    try {
      const response = await postApi<FavoriteResponse>('toggle_favorite.php', {
        user_id: userId,
        product_id: productId,
      });

      if (response.result !== 'success') {
        throw new Error(response.message || 'Barang gagal dihapus dari favorit.');
      }

      setItems((current) => current.filter((item) => Number(item.id) !== productId));
    } catch (error) {
      Alert.alert(
        'Tidak dapat menghapus favorit',
        error instanceof Error ? error.message : 'Terjadi kesalahan.',
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const openProduct = (item: FavoriteApiProduct) => {
    const mapped = mapFavoriteProduct(item);
    if (!Number.isInteger(mapped.id) || mapped.id <= 0) {
      Alert.alert('Detail barang', 'ID produk tidak valid.');
      return;
    }
    onSelectProduct(mapped);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={onBack} accessibilityRole="button">
          <MaterialCommunityIcons name="arrow-left" size={22} color="#5268B5" />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Barang Favorit</Text>
          <Text style={styles.subtitle}>Kumpulan barang yang kamu simpan</Text>
        </View>
        <Pressable
          style={styles.refreshButton}
          onPress={() => void loadFavorites(true)}
          disabled={isRefreshing || isLoading}
          accessibilityRole="button"
          accessibilityLabel="Muat ulang favorit"
        >
          <MaterialCommunityIcons name="refresh" size={21} color="#5268B5" />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#99ACFF" />
          <Text style={styles.stateText}>Memuat barang favorit...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <View style={styles.stateIconWrap}>
            <MaterialCommunityIcons name="alert-circle-outline" size={34} color="#7D89C7" />
          </View>
          <Text style={styles.emptyTitle}>Favorit belum dapat dimuat</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <Pressable style={styles.retryButton} onPress={() => void loadFavorites()}>
            <Text style={styles.retryText}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.centerState}>
          <View style={styles.stateIconWrap}>
            <MaterialCommunityIcons name="heart-outline" size={36} color="#99ACFF" />
          </View>
          <Text style={styles.emptyTitle}>Belum ada barang favorit</Text>
          <Text style={styles.stateText}>
            Tekan ikon hati pada barang di katalog untuk menyimpannya di sini.
          </Text>
          <Pressable style={styles.retryButton} onPress={onBack}>
            <Text style={styles.retryText}>Kembali ke Beranda</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void loadFavorites(true)}
              tintColor="#99ACFF"
              colors={['#99ACFF']}
            />
          }
        >
          <Text style={styles.countLabel}>{items.length} barang tersimpan</Text>
          {items.map((item) => {
            const imageUrl = getImageUrl(item.image);
            const productId = Number(item.id);
            return (
              <View key={String(item.id)} style={styles.productCard}>
                <Pressable
                  style={styles.imageButton}
                  onPress={() => openProduct(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Lihat ${item.product_name}`}
                >
                  {imageUrl ? (
                    <Image source={{ uri: imageUrl }} style={styles.productImage} resizeMode="cover" />
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <MaterialCommunityIcons name="shopping-outline" size={29} color="#9AA4C7" />
                    </View>
                  )}
                </Pressable>

                <Pressable style={styles.productInfo} onPress={() => openProduct(item)}>
                  <Text style={styles.productName} numberOfLines={2}>{item.product_name}</Text>
                  <Text style={styles.tripName} numberOfLines={1}>
                    {item.trip_name || 'Open Trip'} · {item.destination || '-'}
                  </Text>
                  <Text style={styles.price}>{formatRupiah(item.price)}</Text>
                  <Text style={styles.stockText}>
                    {Number(item.stock) > 0 ? `Stok ${Number(item.stock)}` : 'Stok habis'}
                  </Text>
                </Pressable>

                <Pressable
                  style={[styles.removeButton, busyProductId === productId && styles.busyButton]}
                  onPress={() => void removeFavorite(item)}
                  disabled={busyProductId === productId}
                  accessibilityRole="button"
                  accessibilityLabel={`Hapus ${item.product_name} dari favorit`}
                >
                  {busyProductId === productId ? (
                    <ActivityIndicator size="small" color="#E56B83" />
                  ) : (
                    <MaterialCommunityIcons name="heart-remove-outline" size={22} color="#E56B83" />
                  )}
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  header: {
    paddingTop: 48,
    paddingHorizontal: 18,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECEAF2',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#F1F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, marginLeft: 12 },
  title: { color: '#30364B', fontSize: 18, fontWeight: '900' },
  subtitle: { color: '#858A9B', fontSize: 10, marginTop: 3 },
  refreshButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  stateIconWrap: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { color: '#30364B', fontSize: 16, fontWeight: '900', textAlign: 'center' },
  stateText: { color: '#858A9B', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 },
  retryButton: {
    backgroundColor: '#99ACFF',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
    marginTop: 18,
  },
  retryText: { color: '#26345A', fontSize: 11, fontWeight: '900' },
  listContent: { paddingHorizontal: 16, paddingTop: 17, paddingBottom: 34 },
  countLabel: { color: '#858A9B', fontSize: 11, fontWeight: '700', marginBottom: 12 },
  productCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEAF2',
    borderRadius: 16,
    padding: 10,
    marginBottom: 11,
    gap: 11,
  },
  imageButton: { width: 86, height: 90, borderRadius: 12, overflow: 'hidden', backgroundColor: '#EEF0FF' },
  productImage: { width: '100%', height: '100%' },
  imagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  productInfo: { flex: 1, minWidth: 0, paddingVertical: 3 },
  productName: { color: '#30364B', fontSize: 12, lineHeight: 17, fontWeight: '900' },
  tripName: { color: '#858A9B', fontSize: 9, marginTop: 5 },
  price: { color: '#5369B4', fontSize: 13, fontWeight: '900', marginTop: 8 },
  stockText: { color: '#9095A5', fontSize: 9, marginTop: 3 },
  removeButton: {
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: '#FFF0F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  busyButton: { opacity: 0.5 },
});
