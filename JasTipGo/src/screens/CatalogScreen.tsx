import React, { useEffect, useMemo, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AuthUser } from '../types/auth';
import {
  ApiListResponse,
  CatalogCategory,
  CatalogProduct,
  FavoriteResponse,
} from '../types/catalog';
import { postApi } from '../services/api';
import { getImageUrl } from '../services/image';
import { formatRupiah } from '../utils/currency';

interface CatalogScreenProps {
  user: AuthUser;
  onBack: () => void;
  onSelectProduct: (product: CatalogProduct) => void;
}

export default function CatalogScreen({
  user,
  onBack,
  onSelectProduct,
}: CatalogScreenProps) {
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [favoriteBusyId, setFavoriteBusyId] = useState<number | null>(null);

  useEffect(() => {
    let isCurrentRequest = true;
    const delay = search.trim() ? 350 : 0;

    const timer = setTimeout(async () => {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const response = await postApi<ApiListResponse<CatalogProduct[]>>(
          'get_catalog.php',
          {
            cari: search.trim(),
            user_id: user.user_id,
          },
        );

        if (!isCurrentRequest) return;
        if (response.result !== 'success') {
          throw new Error(response.message || 'Katalog gagal dimuat.');
        }

        setProducts(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        if (!isCurrentRequest) return;
        setErrorMessage(
          error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat katalog.',
        );
      } finally {
        if (isCurrentRequest) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    }, delay);

    return () => {
      isCurrentRequest = false;
      clearTimeout(timer);
    };
  }, [search, user.user_id, reloadKey]);

  useEffect(() => {
    let isMounted = true;

    const loadCategories = async () => {
      try {
        const response = await postApi<ApiListResponse<CatalogCategory[]>>(
          'get_categories.php',
        );

        if (!isMounted) return;
        if (response.result === 'success') {
          setCategories(Array.isArray(response.data) ? response.data : []);
        }
      } catch (error) {
        console.warn('Kategori belum dapat dimuat:', error);
      }
    };

    void loadCategories();
    return () => {
      isMounted = false;
    };
  }, []);

  const visibleProducts = useMemo(() => {
    if (selectedCategoryIds.length === 0) return products;

    return products.filter((product) =>
      selectedCategoryIds.some((categoryId) =>
        product.categories?.some((category) => Number(category.id) === categoryId),
      ),
    );
  }, [products, selectedCategoryIds]);

  const toggleCategory = (categoryId: number) => {
    setSelectedCategoryIds((current) =>
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId],
    );
  };

  const toggleFavorite = async (product: CatalogProduct) => {
    if (favoriteBusyId !== null) return;

    const userId = Number(user.user_id);
    const productId = Number(product.id);
    if (!Number.isInteger(userId) || userId <= 0 || !Number.isInteger(productId) || productId <= 0) {
      Alert.alert('Favorit', 'Data akun atau barang tidak valid. Silakan login ulang.');
      return;
    }

    setFavoriteBusyId(productId);

    try {
      const response = await postApi<FavoriteResponse>('toggle_favorite.php', {
        user_id: userId,
        product_id: productId,
      });

      if (response.result !== 'success') {
        throw new Error(response.message || 'Favorit gagal diperbarui.');
      }

      setProducts((current) =>
        current.map((item) =>
          Number(item.id) === productId
            ? { ...item, is_favorite: response.is_favorite === true || String(response.is_favorite) === '1' }
            : item,
        ),
      );
    } catch (error) {
      Alert.alert(
        'Favorit',
        error instanceof Error ? error.message : 'Terjadi kesalahan.',
      );
    } finally {
      setFavoriteBusyId(null);
    }
  };

  const refreshCatalog = () => {
    setIsRefreshing(true);
    setReloadKey((value) => value + 1);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Katalog Barang</Text>
        </View>
        <View style={styles.userMark}>
          <Text style={styles.userMarkText}>{user.name.slice(0, 1).toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.searchBox}>
        <Text style={styles.searchIcon}>⌕</Text>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Cari barang, trip, destinasi, kategori..."
          placeholderTextColor="#A4A099"
          style={styles.searchInput}
          returnKeyType="search"
          autoCapitalize="none"
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')}>
            <Text style={styles.clearSearch}>×</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.categoryHeading}>
        <Text style={styles.sectionTitle}>Kategori</Text>
      </View>
      <ScrollView
        horizontal
        style={styles.categoryViewport}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryList}
      >
        <Pressable
          onPress={() => setSelectedCategoryIds([])}
          style={[
            styles.categoryChip,
            selectedCategoryIds.length === 0 && styles.categoryChipSelected,
          ]}
        >
          <Text
            style={[
              styles.categoryChipText,
              selectedCategoryIds.length === 0 && styles.categoryChipTextSelected,
            ]}
          >
            Semua
          </Text>
        </Pressable>
        {categories.map((category) => {
          const selected = selectedCategoryIds.includes(Number(category.id));
          return (
            <Pressable
              key={category.id}
              onPress={() => toggleCategory(Number(category.id))}
              style={[styles.categoryChip, selected && styles.categoryChipSelected]}
            >
              <Text
                style={[
                  styles.categoryChipText,
                  selected && styles.categoryChipTextSelected,
                ]}
              >
                {category.category_name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.resultsHeader}>
        <View>
          <Text style={styles.sectionTitle}>Barang untuk kamu</Text>
          <Text style={styles.resultsCaption}>
            {visibleProducts.length} barang tersedia dari open trip aktif
          </Text>
        </View>
        <Pressable onPress={refreshCatalog} style={styles.refreshButton}>
          <Text style={styles.refreshText}>Muat ulang</Text>
        </Pressable>
      </View>

      {isLoading && products.length === 0 ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#5268B5" />
          <Text style={styles.stateText}>Memuat katalog...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Text style={styles.stateTitle}>Katalog belum tersedia</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <Pressable style={styles.retryButton} onPress={refreshCatalog}>
            <Text style={styles.retryText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.productGrid}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={refreshCatalog} />
          }
          showsVerticalScrollIndicator={false}
        >
          {isLoading && (
            <View style={styles.inlineLoading}>
              <ActivityIndicator size="small" color="#5268B5" />
              <Text style={styles.inlineLoadingText}>Memperbarui hasil...</Text>
            </View>
          )}

          {visibleProducts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>Barang tidak ditemukan</Text>
              <Text style={styles.stateText}>
                Coba kata kunci atau kategori yang berbeda.
              </Text>
              <Pressable
                onPress={() => {
                  setSearch('');
                  setSelectedCategoryIds([]);
                }}
              >
                <Text style={styles.resetText}>Hapus filter</Text>
              </Pressable>
            </View>
          ) : (
            visibleProducts.map((product) => (
              <View key={product.id} style={styles.productCard}>
                <View style={styles.productImageWrap}>
                  <Pressable
                    style={styles.imageTapArea}
                    onPress={() => onSelectProduct(product)}
                  >
                    {getImageUrl(product.image) ? (
                      <Image
                        source={{ uri: getImageUrl(product.image) as string }}
                        style={styles.productImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.imagePlaceholder}>
                        <Text style={styles.placeholderText}>JasTipGo</Text>
                      </View>
                    )}
                  </Pressable>

                  <Pressable
                    style={[
                      styles.favoriteButton,
                      favoriteBusyId === Number(product.id) && styles.favoriteButtonBusy,
                    ]}
                    onPress={() => void toggleFavorite(product)}
                    disabled={favoriteBusyId === Number(product.id)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={
                      product.is_favorite ? 'Hapus dari favorit' : 'Tambahkan ke favorit'
                    }
                  >
                    <MaterialCommunityIcons
                      name={product.is_favorite ? 'heart' : 'heart-outline'}
                      size={21}
                      color={product.is_favorite ? '#E85D78' : '#858A9B'}
                    />
                  </Pressable>

                  {product.stock <= 0 && (
                    <View style={styles.outOfStockBadge}>
                      <Text style={styles.outOfStockText}>Habis</Text>
                    </View>
                  )}
                </View>

                <Pressable
                  style={({ pressed }) => [styles.productInfo, pressed && styles.cardPressed]}
                  onPress={() => onSelectProduct(product)}
                >
                  <Text style={styles.productName} numberOfLines={2}>
                    {product.product_name}
                  </Text>
                  <Text style={styles.tripName} numberOfLines={1}>
                    {product.trip_name} · {product.destination}
                  </Text>
                  <View style={styles.productCategoryRow}>
                    {(product.categories || []).slice(0, 2).map((category) => (
                      <Text key={category.id} style={styles.productCategory} numberOfLines={1}>
                        {category.category_name}
                      </Text>
                    ))}
                  </View>
                  <View style={styles.cardBottom}>
                    <View>
                      <Text style={styles.priceLabel}>Harga</Text>
                      <Text style={styles.productPrice}>{formatRupiah(product.price)}</Text>
                    </View>
                    <Text style={styles.stockText}>Stok {product.stock}</Text>
                  </View>
                </Pressable>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF', paddingTop: 46 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginBottom: 18,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { color: '#5268B5', fontSize: 31, lineHeight: 34, marginTop: -3 },
  headerText: { flex: 1, marginLeft: 11 },
  eyebrow: { color: '#8B958D', fontSize: 9, letterSpacing: 1.4, fontWeight: '800' },
  title: { color: '#252B27', fontSize: 21, fontWeight: '900', marginTop: 2 },
  userMark: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EEF1FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userMarkText: { color: '#5268B5', fontSize: 15, fontWeight: '900' },
  searchBox: {
    marginHorizontal: 18,
    height: 48,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DE',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
  },
  searchIcon: { color: '#7F8C83', fontSize: 25, marginRight: 9, marginTop: -4 },
  searchInput: { flex: 1, color: '#252B27', fontSize: 12, paddingVertical: 0 },
  clearSearch: { color: '#8B8B84', fontSize: 23, paddingHorizontal: 4 },
  categoryHeading: {
    marginTop: 21,
    marginBottom: 9,
    paddingHorizontal: 19,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: { color: '#2C332E', fontSize: 14, fontWeight: '900' },
  categoryHint: { color: '#9A968E', fontSize: 10 },
  categoryViewport: { height: 42, flexGrow: 0, flexShrink: 0 },
  categoryList: { paddingHorizontal: 18, alignItems: 'center', gap: 8 },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E5DE',
    borderRadius: 20,
  },
  categoryChipSelected: { backgroundColor: '#99ACFF', borderColor: '#99ACFF' },
  categoryChipText: { color: '#706F68', fontSize: 10, fontWeight: '700' },
  categoryChipTextSelected: { color: '#26345A' },
  resultsHeader: {
    paddingHorizontal: 19,
    marginTop: 21,
    marginBottom: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultsCaption: { color: '#969189', fontSize: 10, marginTop: 4 },
  refreshButton: { paddingHorizontal: 10, paddingVertical: 7 },
  refreshText: { color: '#5268B5', fontSize: 10, fontWeight: '800' },
  productGrid: {
    paddingHorizontal: 15,
    paddingBottom: 32,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 11,
  },
  productCard: {
    width: '48.2%',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#EAE6DE',
    overflow: 'hidden',
  },
  cardPressed: { opacity: 0.82 },
  productImageWrap: { height: 132, backgroundColor: '#E9E9E3', position: 'relative' },
  imageTapArea: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  productImage: { width: '100%', height: '100%' },
  imagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF1FF' },
  placeholderText: { color: '#87968C', fontWeight: '900', fontSize: 13, letterSpacing: 1 },
  favoriteButton: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.94)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  favoriteButtonBusy: { opacity: 0.55 },
  outOfStockBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    backgroundColor: '#343A35',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  outOfStockText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  productInfo: { padding: 10 },
  productName: { color: '#292F2A', fontSize: 12, lineHeight: 16, fontWeight: '900', minHeight: 32 },
  tripName: { color: '#8C8A82', fontSize: 9, marginTop: 5 },
  productCategoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, minHeight: 21, marginTop: 7 },
  productCategory: {
    color: '#5268B5',
    backgroundColor: '#EEF1FF',
    overflow: 'hidden',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 3,
    fontSize: 8,
    maxWidth: '100%',
  },
  cardBottom: {
    borderTopWidth: 1,
    borderTopColor: '#F0EEE9',
    paddingTop: 8,
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  priceLabel: { color: '#AAA69E', fontSize: 8 },
  productPrice: { color: '#5268B5', fontSize: 11, fontWeight: '900', marginTop: 2 },
  stockText: { color: '#85877F', fontSize: 9, paddingBottom: 1 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 35 },
  stateTitle: { color: '#343B35', fontSize: 15, fontWeight: '900', marginBottom: 7 },
  stateText: { color: '#929087', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 8 },
  retryButton: { marginTop: 16, backgroundColor: '#99ACFF', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 9 },
  retryText: { color: '#26345A', fontSize: 11, fontWeight: '800' },
  emptyState: { width: '100%', paddingVertical: 55, alignItems: 'center' },
  emptyTitle: { color: '#333A34', fontSize: 14, fontWeight: '900' },
  resetText: { color: '#5268B5', fontSize: 11, fontWeight: '800', marginTop: 13 },
  inlineLoading: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 5 },
  inlineLoadingText: { color: '#8F8C84', fontSize: 10 },
});
