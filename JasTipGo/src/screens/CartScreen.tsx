import React, { useCallback, useEffect, useState } from 'react';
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
  CartActionResponse,
  CartItem,
  CartResponse,
  CheckoutResponse,
} from '../types/cart';
import { postApi } from '../services/api';
import { formatRupiah } from '../utils/currency';
import { getImageUrl } from '../services/image';

interface CartScreenProps {
  user: AuthUser;
  onBack: () => void;
  onBalanceChange: (balance: number) => Promise<void> | void;
}

export default function CartScreen({ user, onBack, onBalanceChange }: CartScreenProps) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [grandTotal, setGrandTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadCart = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await postApi<CartResponse>('get_cart.php', {
        user_id: user.user_id,
      });

      if (response.result !== 'success') {
        throw new Error(response.message || 'Keranjang gagal dimuat.');
      }

      setItems(response.data || []);
      setGrandTotal(Number(response.grand_total || 0));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, [user.user_id]);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  const updateQuantity = async (item: CartItem, quantity: number) => {
    if (busyItemId !== null) return;
    setBusyItemId(item.cart_item_id);

    try {
      const response = await postApi<CartActionResponse>('update_cart_item.php', {
        cart_item_id: item.cart_item_id,
        quantity,
      });

      if (response.result !== 'success') {
        throw new Error(response.message || 'Keranjang gagal diperbarui.');
      }

      await loadCart(false);
    } catch (error) {
      Alert.alert('Keranjang', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setBusyItemId(null);
    }
  };

  const removeItem = (item: CartItem) => {
    Alert.alert('Hapus barang?', `Hapus ${item.product_name} dari keranjang?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => void updateQuantity(item, 0),
      },
    ]);
  };

  const processCheckout = async () => {
    if (isCheckingOut || items.length === 0) return;
    setIsCheckingOut(true);

    try {
      const response = await postApi<CheckoutResponse>('checkout.php', {
        user_id: user.user_id,
      });

      if (response.result !== 'success') {
        throw new Error(response.message || 'Checkout gagal.');
      }

      if (typeof response.new_balance === 'number') {
        await onBalanceChange(response.new_balance);
      }

      setItems([]);
      setGrandTotal(0);

      const orderList = (response.orders || [])
        .map((order) => `${order.order_code} — ${formatRupiah(order.total_amount)}`)
        .join('\n');

      Alert.alert(
        'Checkout berhasil',
        `${response.message || 'Pesanan berhasil dibuat.'}\n\n${orderList}\n\nSisa saldo: ${formatRupiah(response.new_balance || 0)}`,
        [{ text: 'OK', onPress: () => void loadCart(false) }],
      );
    } catch (error) {
      Alert.alert('Checkout gagal', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setIsCheckingOut(false);
    }
  };

  const confirmCheckout = () => {
    Alert.alert(
      'Konfirmasi checkout',
      `Kamu akan membayar ${formatRupiah(grandTotal)} dari saldo akun. Lanjutkan?`,
      [
        { text: 'Periksa lagi', style: 'cancel' },
        { text: 'Checkout', onPress: () => void processCheckout() },
      ],
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerTextWrap}>
          <Text style={styles.topTitle}>Keranjang</Text>
          <Text style={styles.topSubtitle}>{items.length} barang</Text>
        </View>
        <Pressable onPress={() => void loadCart()} style={styles.refreshButton}>
          <Text style={styles.refreshText}>Muat ulang</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#5268B5" />
          <Text style={styles.mutedText}>Memuat keranjang...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Text style={styles.errorTitle}>Keranjang belum dapat dimuat</Text>
          <Text style={styles.mutedText}>{errorMessage}</Text>
          <Pressable style={styles.primaryButton} onPress={() => void loadCart()}>
            <Text style={styles.primaryButtonText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🛍</Text>
          <Text style={styles.emptyTitle}>Keranjang masih kosong</Text>
          <Text style={styles.mutedText}>Pilih barang dari katalog untuk mulai menitip.</Text>
          <Pressable style={styles.primaryButton} onPress={onBack}>
            <Text style={styles.primaryButtonText}>Kembali ke halaman utama</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {items.map((item) => {
              const imageUrl = getImageUrl(item.image);
              const isBusy = busyItemId === item.cart_item_id;

              return (
                <View key={item.cart_item_id} style={styles.itemCard}>
                  {imageUrl ? (
                    <Image source={{ uri: imageUrl }} style={styles.productImage} />
                  ) : (
                    <View style={[styles.productImage, styles.imagePlaceholder]}>
                      <Text style={styles.placeholderText}>JT</Text>
                    </View>
                  )}

                  <View style={styles.itemInfo}>
                    <Text style={styles.productName} numberOfLines={2}>{item.product_name}</Text>
                    <Text style={styles.tripName} numberOfLines={1}>{item.trip_name}</Text>
                    <Text style={styles.destination} numberOfLines={1}>{item.destination}</Text>
                    <Text style={styles.unitPrice}>{formatRupiah(Number(item.price))} / barang</Text>
                    <Text style={styles.subtotal}>{formatRupiah(Number(item.subtotal))}</Text>

                    <View style={styles.itemBottomRow}>
                      <View style={styles.quantityControl}>
                        <Pressable
                          disabled={isBusy}
                          onPress={() => void updateQuantity(item, item.quantity - 1)}
                          style={styles.quantityButton}
                        >
                          <Text style={styles.quantityButtonText}>−</Text>
                        </Pressable>
                        <Text style={styles.quantityValue}>{isBusy ? '…' : item.quantity}</Text>
                        <Pressable
                          disabled={isBusy || item.quantity >= item.stock}
                          onPress={() => void updateQuantity(item, item.quantity + 1)}
                          style={styles.quantityButton}
                        >
                          <Text style={styles.quantityButtonText}>+</Text>
                        </Pressable>
                      </View>
                      <Pressable disabled={isBusy} onPress={() => removeItem(item)}>
                        <Text style={styles.removeText}>Hapus</Text>
                      </Pressable>
                    </View>
                    <Text style={styles.stockInfo}>Stok tersedia: {item.stock}</Text>
                  </View>
                </View>
              );
            })}

            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Ringkasan pembayaran</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total barang</Text>
                <Text style={styles.summaryValue}>{items.reduce((sum, item) => sum + item.quantity, 0)} pcs</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total pembayaran</Text>
                <Text style={styles.totalValue}>{formatRupiah(grandTotal)}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Saldo saat ini</Text>
                <Text style={styles.summaryValue}>{formatRupiah(Number(user.balance))}</Text>
              </View>
              {Number(user.balance) < grandTotal && (
                <Text style={styles.insufficientText}>Saldo belum mencukupi. Silakan top up terlebih dahulu.</Text>
              )}
            </View>
          </ScrollView>

          <View style={styles.bottomBar}>
            <View style={styles.bottomTotal}>
              <Text style={styles.bottomLabel}>Total pembayaran</Text>
              <Text style={styles.bottomAmount}>{formatRupiah(grandTotal)}</Text>
            </View>
            <Pressable
              disabled={isCheckingOut || items.length === 0}
              onPress={confirmCheckout}
              style={[styles.checkoutButton, isCheckingOut && styles.disabledButton]}
            >
              {isCheckingOut ? (
                <ActivityIndicator color="#26345A" />
              ) : (
                <Text style={styles.checkoutButtonText}>Checkout</Text>
              )}
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: {
    paddingHorizontal: 18,
    paddingTop: 49,
    paddingBottom: 15,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE9E3',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EEF1FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { color: '#5268B5', fontSize: 30, lineHeight: 33, marginTop: -4 },
  headerTextWrap: { flex: 1, marginLeft: 12 },
  topTitle: { color: '#252824', fontSize: 19, fontWeight: '900' },
  topSubtitle: { color: '#929087', fontSize: 10, marginTop: 2 },
  refreshButton: { paddingHorizontal: 9, paddingVertical: 8 },
  refreshText: { color: '#5268B5', fontSize: 11, fontWeight: '800' },
  listContent: { padding: 16, paddingBottom: 25 },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: '#ECE9E3',
  },
  productImage: { width: 94, height: 112, borderRadius: 11, backgroundColor: '#EDEBE5' },
  imagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: '#789085', fontSize: 22, fontWeight: '900' },
  itemInfo: { flex: 1, marginLeft: 12 },
  productName: { color: '#292E2A', fontSize: 13, fontWeight: '900', lineHeight: 18 },
  tripName: { color: '#5268B5', fontSize: 10, fontWeight: '800', marginTop: 4 },
  destination: { color: '#97928A', fontSize: 10, marginTop: 2 },
  unitPrice: { color: '#88847D', fontSize: 10, marginTop: 8 },
  subtotal: { color: '#5268B5', fontSize: 13, fontWeight: '900', marginTop: 2 },
  itemBottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  quantityControl: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EEF1FF', borderRadius: 8 },
  quantityButton: { width: 28, height: 27, alignItems: 'center', justifyContent: 'center' },
  quantityButtonText: { color: '#5268B5', fontSize: 17, fontWeight: '700' },
  quantityValue: { minWidth: 24, textAlign: 'center', color: '#303630', fontSize: 11, fontWeight: '900' },
  removeText: { color: '#B65B50', fontSize: 10, fontWeight: '800' },
  stockInfo: { color: '#A19C93', fontSize: 9, marginTop: 5 },
  summaryCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginTop: 4, borderWidth: 1, borderColor: '#ECE9E3' },
  summaryTitle: { color: '#292E2A', fontSize: 14, fontWeight: '900', marginBottom: 13 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  summaryLabel: { color: '#85817B', fontSize: 11 },
  summaryValue: { color: '#393E39', fontSize: 11, fontWeight: '700' },
  totalValue: { color: '#5268B5', fontSize: 15, fontWeight: '900' },
  summaryDivider: { height: 1, backgroundColor: '#EEECE6', marginVertical: 4 },
  insufficientText: { color: '#B65B50', fontSize: 10, marginTop: 3, lineHeight: 15 },
  bottomBar: { backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#ECE9E3', paddingHorizontal: 17, paddingTop: 12, paddingBottom: 22, flexDirection: 'row', alignItems: 'center', gap: 12 },
  bottomTotal: { flex: 1 },
  bottomLabel: { color: '#969188', fontSize: 9 },
  bottomAmount: { color: '#5268B5', fontSize: 16, fontWeight: '900', marginTop: 3 },
  checkoutButton: { backgroundColor: '#99ACFF', minWidth: 132, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 14, borderRadius: 12 },
  checkoutButtonText: { color: '#26345A', fontSize: 12, fontWeight: '900' },
  disabledButton: { opacity: 0.6 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 11 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  emptyIcon: { fontSize: 40, marginBottom: 8 },
  emptyTitle: { color: '#292E2A', fontSize: 17, fontWeight: '900', marginBottom: 7 },
  errorTitle: { color: '#292E2A', fontSize: 16, fontWeight: '900', textAlign: 'center' },
  mutedText: { color: '#918D85', fontSize: 11, textAlign: 'center', lineHeight: 17 },
  primaryButton: { marginTop: 16, backgroundColor: '#99ACFF', borderRadius: 11, paddingHorizontal: 17, paddingVertical: 12 },
  primaryButtonText: { color: '#26345A', fontSize: 11, fontWeight: '800' },
});
