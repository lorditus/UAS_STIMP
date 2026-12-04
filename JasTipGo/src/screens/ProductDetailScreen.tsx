import React, { useEffect, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AuthUser } from '../types/auth';
import {
  ApiListResponse,
  CatalogProduct,
  FavoriteResponse,
  ProductCategory,
} from '../types/catalog';
import { postApi } from '../services/api';
import { getImageUrl } from '../services/image';
import { formatRupiah } from '../utils/currency';

interface ProductDetailScreenProps {
  user: AuthUser;
  productId: number;
  initialProduct?: CatalogProduct | null;
  onBack: () => void;
}

/**
 * Normalisasi data katalog agar layar detail tetap aman bila PHP mengirim
 * angka sebagai string, kategori kosong, atau field opsional bernilai null.
 */
function normalizeProduct(data: Partial<CatalogProduct> | null | undefined): CatalogProduct | null {
  if (!data) return null;

  const id = Number(data.id);
  if (!Number.isInteger(id) || id <= 0) return null;

  const categories: ProductCategory[] = Array.isArray(data.categories)
    ? data.categories.map((category) => ({
        id: Number(category?.id) || 0,
        category_name: String(category?.category_name ?? ''),
      })).filter((category) => category.id > 0)
    : [];

  const favoriteValue = data.is_favorite;

  return {
    id,
    trip_id: Number(data.trip_id) || 0,
    product_name: String(data.product_name ?? 'Produk'),
    description: data.description == null ? null : String(data.description),
    price: Number(data.price) || 0,
    stock: Math.max(0, Number(data.stock) || 0),
    image: data.image == null ? null : String(data.image),
    is_active: Number(data.is_active) || 0,
    trip_name: String(data.trip_name ?? '-'),
    destination: String(data.destination ?? '-'),
    departure_date: data.departure_date ? String(data.departure_date) : undefined,
    return_date: data.return_date ? String(data.return_date) : undefined,
    trip_status: String(data.trip_status ?? 'active'),
    jastiper_id: Number(data.jastiper_id) || 0,
    jastiper_name: String(data.jastiper_name ?? 'Jastiper'),
    categories,
    is_favorite: favoriteValue === true || String(favoriteValue) === '1',
    jastiper_photo: data.jastiper_photo == null ? null : String(data.jastiper_photo),
    jastiper_rating: Number(data.jastiper_rating) || 0,
  };
}

export default function ProductDetailScreen({
  user,
  productId,
  initialProduct,
  onBack,
}: ProductDetailScreenProps) {
  const [product, setProduct] = useState<CatalogProduct | null>(
    () => normalizeProduct(initialProduct),
  );
  const [isLoading, setIsLoading] = useState(!initialProduct);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isFavoriteBusy, setIsFavoriteBusy] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    // Katalog sudah membawa data produk. Prioritaskan objek tersebut dan
    // gunakan ID numerik yang valid jika perlu memuat detail dari backend.
    const fromCatalog = normalizeProduct(initialProduct);
    const parsedProductId = Number(productId);
    const effectiveProductId = Number.isInteger(parsedProductId) && parsedProductId > 0
      ? parsedProductId
      : fromCatalog?.id;

    if (fromCatalog && (!effectiveProductId || fromCatalog.id === effectiveProductId)) {
      setProduct(fromCatalog);
      setQuantity(1);
      setErrorMessage('');
      setIsLoading(false);
      return () => {
        isMounted = false;
      };
    }

    if (!effectiveProductId || !Number.isInteger(effectiveProductId) || effectiveProductId <= 0) {
      setProduct(null);
      setErrorMessage('ID barang tidak valid. Kembali ke katalog dan pilih barang lagi.');
      setIsLoading(false);
      return () => {
        isMounted = false;
      };
    }

    const loadProduct = async () => {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const response = await postApi<ApiListResponse<CatalogProduct>>(
          'get_product_detail.php',
          { id: effectiveProductId, user_id: Number(user.user_id) },
        );

        if (!isMounted) return;
        if (response?.result !== 'success' || !response.data) {
          throw new Error(response?.message || 'Detail barang tidak ditemukan.');
        }

        const normalized = normalizeProduct(response.data);
        if (!normalized) {
          throw new Error('Data detail barang dari server tidak lengkap.');
        }

        setProduct(normalized);
        setQuantity(1);
      } catch (error) {
        if (!isMounted) return;
        setProduct(null);
        setErrorMessage(
          error instanceof Error ? error.message : 'Gagal memuat detail barang.',
        );
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void loadProduct();
    return () => {
      isMounted = false;
    };
  }, [initialProduct, productId, user.user_id]);

  const toggleFavorite = async () => {
    if (!product || isFavoriteBusy) return;

    const userId = Number(user.user_id);
    const currentProductId = Number(product.id);
    if (
      !Number.isInteger(userId) || userId <= 0 ||
      !Number.isInteger(currentProductId) || currentProductId <= 0
    ) {
      Alert.alert('Favorit', 'Data akun atau barang tidak valid. Silakan login ulang.');
      return;
    }

    setIsFavoriteBusy(true);
    try {
      const response = await postApi<FavoriteResponse>('toggle_favorite.php', {
        user_id: userId,
        product_id: currentProductId,
      });

      if (response?.result !== 'success') {
        throw new Error(response?.message || 'Favorit gagal diperbarui.');
      }

      const nextFavorite = response.is_favorite === true ||
        String(response.is_favorite) === '1';
      setProduct((current) => current
        ? { ...current, is_favorite: nextFavorite }
        : current);
    } catch (error) {
      Alert.alert('Favorit', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setIsFavoriteBusy(false);
    }
  };

  const addToCart = async () => {
    if (!product || isAddingToCart) return;
    if (product.stock <= 0 || quantity > product.stock) {
      Alert.alert('Stok tidak cukup', 'Jumlah barang melebihi stok yang tersedia.');
      return;
    }

    setIsAddingToCart(true);
    try {
      const response = await postApi<{ result: 'success' | 'error'; message?: string }>(
        'add_to_cart.php',
        {
          user_id: Number(user.user_id),
          product_id: Number(product.id),
          quantity,
        },
      );

      if (response?.result !== 'success') {
        throw new Error(response?.message || 'Barang gagal ditambahkan ke keranjang.');
      }

      Alert.alert('Berhasil', response.message || 'Barang ditambahkan ke keranjang.');
    } catch (error) {
      Alert.alert(
        'Tidak dapat menambahkan barang',
        error instanceof Error ? error.message : 'Terjadi kesalahan.',
      );
    } finally {
      setIsAddingToCart(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#5268B5" />
        <Text style={styles.stateText}>Memuat detail barang...</Text>
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.errorTitle}>Detail barang tidak tersedia</Text>
        <Text style={styles.stateText}>{errorMessage || 'Silakan coba lagi.'}</Text>
        <Pressable style={styles.backPrimaryButton} onPress={onBack}>
          <Text style={styles.backPrimaryText}>Kembali ke katalog</Text>
        </Pressable>
      </View>
    );
  }

  const imageUrl = getImageUrl(product.image);
  const canBuy = product.stock > 0 &&
    product.trip_status !== 'completed' && product.trip_status !== 'cancelled';
  const safeCategories = Array.isArray(product.categories) ? product.categories : [];

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Detail Barang</Text>
        <Pressable
          style={[styles.favoriteButton, isFavoriteBusy && styles.favoriteButtonBusy]}
          onPress={() => void toggleFavorite()}
          disabled={isFavoriteBusy}
          accessibilityRole="button"
          accessibilityLabel={product.is_favorite ? 'Hapus dari favorit' : 'Tambahkan ke favorit'}
        >
          <MaterialCommunityIcons
            name={product.is_favorite ? 'heart' : 'heart-outline'}
            size={21}
            color={product.is_favorite ? '#E85D78' : '#858A9B'}
          />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.imageWrap}>
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.image}
              resizeMode="cover"
              onError={() => console.warn('Gambar detail produk tidak dapat dimuat:', imageUrl)}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Text style={styles.placeholderText}>JasTipGo</Text>
            </View>
          )}
        </View>

        <View style={styles.productHeader}>
          <View style={styles.stockBadge}>
            <Text style={styles.stockBadgeText}>{product.stock > 0 ? `Stok ${product.stock}` : 'Stok habis'}</Text>
          </View>
          <Text style={styles.productName}>{product.product_name}</Text>
          <Text style={styles.price}>{formatRupiah(product.price)}</Text>
          <Text style={styles.priceCaption}>Harga per barang</Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Informasi barang</Text>
          <Text style={styles.description}>
            {product.description?.trim() || 'Belum ada deskripsi untuk barang ini.'}
          </Text>
          <Text style={styles.fieldLabel}>Kategori</Text>
          <View style={styles.categoryRow}>
            {safeCategories.length > 0 ? (
              safeCategories.map((category, index) => (
                <View key={`${category.id}-${index}`} style={styles.categoryTag}>
                  <Text style={styles.categoryTagText}>{category.category_name}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.mutedText}>Belum ada kategori</Text>
            )}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Informasi open trip</Text>
          <Text style={styles.tripName}>{product.trip_name || '-'}</Text>
          <Text style={styles.destination}>{product.destination || '-'}</Text>
          <View style={styles.tripDates}>
            <View style={styles.dateItem}>
              <Text style={styles.fieldLabel}>Keberangkatan</Text>
              <Text style={styles.dateValue}>{formatDate(product.departure_date)}</Text>
            </View>
            <View style={styles.dateItem}>
              <Text style={styles.fieldLabel}>Kepulangan</Text>
              <Text style={styles.dateValue}>{formatDate(product.return_date)}</Text>
            </View>
          </View>
          <View style={styles.jastiperRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{product.jastiper_name?.slice(0, 1).toUpperCase() || 'J'}</Text>
            </View>
            <View>
              <Text style={styles.fieldLabel}>Jastiper</Text>
              <Text style={styles.jastiperName}>{product.jastiper_name || 'Jastiper'}</Text>
            </View>
          </View>
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>

      <View style={styles.bottomBar}>
        <View style={styles.quantityBox}>
          <Pressable
            disabled={quantity <= 1}
            onPress={() => setQuantity((value) => Math.max(1, value - 1))}
            style={styles.quantityButton}
          >
            <Text style={styles.quantityButtonText}>−</Text>
          </Pressable>
          <Text style={styles.quantityValue}>{quantity}</Text>
          <Pressable
            disabled={!canBuy || quantity >= product.stock}
            onPress={() => setQuantity((value) => Math.min(product.stock, value + 1))}
            style={styles.quantityButton}
          >
            <Text style={styles.quantityButtonText}>+</Text>
          </Pressable>
        </View>
        <Pressable
          disabled={!canBuy || isAddingToCart}
          onPress={() => void addToCart()}
          style={[styles.addButton, (!canBuy || isAddingToCart) && styles.disabledButton]}
        >
          {isAddingToCart ? (
            <ActivityIndicator color="#26345A" />
          ) : (
            <Text style={styles.addButtonText}>{canBuy ? 'Tambah ke Keranjang' : 'Stok Tidak Tersedia'}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

function formatDate(value?: string) {
  if (!value) return '-';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: {
    paddingTop: 47,
    paddingHorizontal: 18,
    paddingBottom: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DE' },
  backText: { color: '#5268B5', fontSize: 31, lineHeight: 34, marginTop: -3 },
  topTitle: { color: '#292F2A', fontSize: 16, fontWeight: '900' },
  favoriteButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EAE6DE', alignItems: 'center', justifyContent: 'center' },
  favoriteButtonBusy: { opacity: 0.55 },

  content: { paddingHorizontal: 18, paddingBottom: 25 },
  imageWrap: { height: 245, borderRadius: 18, overflow: 'hidden', backgroundColor: '#EEF1FF' },
  image: { width: '100%', height: '100%' },
  imagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: '#87968C', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  productHeader: { paddingTop: 17, paddingBottom: 18 },
  stockBadge: { alignSelf: 'flex-start', backgroundColor: '#EEF1FF', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7 },
  stockBadgeText: { color: '#5268B5', fontSize: 9, fontWeight: '800' },
  productName: { color: '#282F29', fontSize: 23, fontWeight: '900', marginTop: 10 },
  price: { color: '#5268B5', fontSize: 21, fontWeight: '900', marginTop: 8 },
  priceCaption: { color: '#9A968E', fontSize: 10, marginTop: 3 },
  sectionCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#EAE6DE', padding: 16, marginBottom: 12 },
  sectionTitle: { color: '#303731', fontSize: 14, fontWeight: '900', marginBottom: 11 },
  description: { color: '#777970', fontSize: 12, lineHeight: 19 },
  fieldLabel: { color: '#9A968E', fontSize: 9, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  categoryTag: { backgroundColor: '#EEF1FF', borderRadius: 7, paddingHorizontal: 9, paddingVertical: 6 },
  categoryTagText: { color: '#5268B5', fontSize: 10, fontWeight: '700' },
  mutedText: { color: '#A5A198', fontSize: 10 },
  tripName: { color: '#323A34', fontSize: 14, fontWeight: '900' },
  destination: { color: '#8B887F', fontSize: 11, marginTop: 4 },
  tripDates: { flexDirection: 'row', gap: 25 },
  dateItem: { flex: 1 },
  dateValue: { color: '#4D554E', fontSize: 11, fontWeight: '800' },
  jastiperRow: { flexDirection: 'row', alignItems: 'center', marginTop: 7 },
  avatar: { width: 35, height: 35, borderRadius: 18, backgroundColor: '#EEF1FF', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  avatarText: { color: '#5268B5', fontSize: 13, fontWeight: '900' },
  jastiperName: { color: '#3D443E', fontSize: 11, fontWeight: '800' },
  bottomSpace: { height: 10 },
  bottomBar: { flexDirection: 'row', gap: 10, paddingHorizontal: 17, paddingTop: 11, paddingBottom: 21, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#EAE6DE', alignItems: 'center' },
  quantityBox: { flexDirection: 'row', height: 45, alignItems: 'center', borderRadius: 11, borderWidth: 1, borderColor: '#E6E3DC', backgroundColor: '#FAF9F6' },
  quantityButton: { width: 35, height: 43, alignItems: 'center', justifyContent: 'center' },
  quantityButtonText: { color: '#5268B5', fontSize: 20, fontWeight: '700' },
  quantityValue: { width: 22, textAlign: 'center', color: '#303731', fontSize: 12, fontWeight: '900' },
  addButton: { flex: 1, height: 46, borderRadius: 11, backgroundColor: '#99ACFF', alignItems: 'center', justifyContent: 'center' },
  addButtonText: { color: '#26345A', fontSize: 11, fontWeight: '900' },
  disabledButton: { backgroundColor: '#A9B0AA' },
  centerState: { flex: 1, backgroundColor: '#F5F3EF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  stateText: { color: '#918D85', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 9 },
  errorTitle: { color: '#343B35', fontSize: 15, fontWeight: '900' },
  backPrimaryButton: { marginTop: 18, backgroundColor: '#99ACFF', borderRadius: 9, paddingHorizontal: 17, paddingVertical: 11 },
  backPrimaryText: { color: '#26345A', fontSize: 11, fontWeight: '800' },
});
