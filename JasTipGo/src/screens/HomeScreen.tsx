import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AuthUser, UserRole } from '../types/auth';
import { formatRupiah } from '../utils/currency';
import TrackingScreen from './TrackingScreen';
import ReviewsScreen from './ReviewsScreen';

interface HomeScreenProps {
  user: AuthUser;
  onChangeRole: (role: UserRole) => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenCatalog: () => void;
  onOpenProfile: () => void;
  onOpenFavorites: () => void;
  onOpenCart: () => void;
  onOpenWallet: () => void;
  onOpenTrips: () => void;
  onOpenProducts: () => void;
  onOpenTripSummary: () => void;
  onOpenRequests: () => void;
  onOpenOrders: () => void;
  onOpenLiveTrip: () => void;
}

const buyerFeatures = [
  { title: 'Katalog Barang', description: 'Cari barang dari berbagai open trip'},
  { title: 'Request Barang', description: 'Ajukan barang yang belum tersedia'},
  { title: 'Keranjang', description: 'Periksa barang sebelum checkout'},
  { title: 'Pesanan Saya', description: 'Lihat status dan riwayat pesanan'},
  { title: 'Tracking Jastiper', description: 'Pantau riwayat check-in perjalanan pesananmu'},
  { title: 'Saldo & Top Up', description: 'Kelola saldo untuk pembayaran'},
  { title: 'Favorit', description: 'Barang yang kamu simpan'},
  { title: 'Profil Saya', description: 'Lihat dan perbarui informasi akun'},
];

const shopperFeatures = [
  { title: 'Open Trip', description: 'Buat dan kelola perjalanan jastip'},
  { title: 'Produk Saya', description: 'Kelola barang dan stok katalog'},
  { title: 'Request Masuk', description: 'Tinjau request dari penitip' },
  { title: 'Ringkasan Pesanan', description: 'Lihat barang yang dipesan seluruh pembeli' },
  { title: 'Pesanan Masuk', description: 'Proses, selesaikan, atau batalkan pesanan' },
  { title: 'Live Trip', description: 'Check-in lokasi selama perjalanan' },
  { title: 'Riwayat Live Trip', description: 'Lihat peta dan riwayat check-in perjalananmu' },
  { title: 'Saldo & Riwayat', description: 'Lihat pemasukan dan transaksi' },
  { title: 'Ulasan Saya', description: 'Lihat rating dan komentar dari penitip' },
  { title: 'Profil Saya', description: 'Lihat dan perbarui informasi akun' },
];

export default function HomeScreen({
  user,
  onChangeRole,
  onLogout,
  onOpenCatalog,
  onOpenProfile,
  onOpenFavorites,
  onOpenCart,
  onOpenWallet,
  onOpenTrips,
  onOpenProducts,
  onOpenTripSummary,
  onOpenRequests,
  onOpenOrders,
  onOpenLiveTrip,
}: HomeScreenProps) {
  const isBuyer = user.active_role === 'penitip';
  const features = isBuyer ? buyerFeatures : shopperFeatures;
  const otherRole: UserRole = isBuyer ? 'jastiper' : 'penitip';
  const hasOtherRole = user.roles.includes(otherRole);
  const [showTracking, setShowTracking] = useState(false);
  const [showReviews, setShowReviews] = useState(false);

  if (showTracking) {
    return <TrackingScreen user={user} onBack={() => setShowTracking(false)} />;
  }

  if (showReviews && !isBuyer) {
    return <ReviewsScreen user={user} onBack={() => setShowReviews(false)} />;
  }

  const handleChangeRole = async () => {
    try {
      await onChangeRole(otherRole);
    } catch (error) {
      Alert.alert(
        'Tidak dapat mengganti peran',
        error instanceof Error ? error.message : 'Terjadi kesalahan.',
      );
    }
  };

  const handleLogout = () => {
    Alert.alert('Keluar dari akun?', 'Sesi login akan dihapus dari perangkat.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => void onLogout() },
    ]);
  };

  const handleFeaturePress = (title: string) => {
    if (title === 'Profil Saya') {
      onOpenProfile();
      return;
    }
    if (isBuyer && title === 'Katalog Barang') {
      onOpenCatalog();
      return;
    }
    if (isBuyer && title === 'Favorit') {
      onOpenFavorites();
      return;
    }
    if (isBuyer && title === 'Keranjang') {
      onOpenCart();
      return;
    }
    if (isBuyer && title === 'Tracking Jastiper') {
      setShowTracking(true);
      return;
    }
    if ((isBuyer && title === 'Request Barang') || (!isBuyer && title === 'Request Masuk')) {
      onOpenRequests();
      return;
    }
    if ((isBuyer && title === 'Pesanan Saya') || (!isBuyer && title === 'Pesanan Masuk')) {
      onOpenOrders();
      return;
    }
    if (title.startsWith('Saldo')) {
      onOpenWallet();
      return;
    }
    if (!isBuyer && title === 'Open Trip') {
      onOpenTrips();
      return;
    }
    if (!isBuyer && title === 'Produk Saya') {
      onOpenProducts();
      return;
    }
    if (!isBuyer && title === 'Ringkasan Pesanan') {
      onOpenTripSummary();
      return;
    }
    if (!isBuyer && title === 'Live Trip') {
      onOpenLiveTrip();
      return;
    }
    if (!isBuyer && title === 'Riwayat Live Trip') {
      setShowTracking(true);
      return;
    }
    if (!isBuyer && title === 'Ulasan Saya') {
      setShowReviews(true);
      return;
    }

    Alert.alert(
      title,
      'Menu ini akan kita kerjakan pada tahap berikutnya.',
    );
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.brand}>JasTipGo</Text>
          <Text style={styles.greeting}>Halo, {user.name}!</Text>
        </View>
        <Pressable style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Keluar</Text>
        </Pressable>
      </View>

      <View style={styles.roleCard}>
        <View style={styles.roleCardText}>
          <Text style={styles.smallLabel}>KAMU SEDANG MENGGUNAKAN</Text>
          <Text style={styles.roleTitle}>{isBuyer ? 'Penitip' : 'Jastiper'}</Text>
          <Text style={styles.roleDescription}>
            {isBuyer
              ? 'Temukan barang dan titipkan ke traveler.'
              : 'Buka perjalanan dan bantu orang mendapatkan barang.'}
          </Text>
        </View>
        {hasOtherRole && (
          <Pressable style={styles.switchButton} onPress={handleChangeRole}>
            <Text style={styles.switchButtonText}>Ganti ke {isBuyer ? 'Jastiper' : 'Penitip'}</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Saldo akun</Text>
        <Text style={styles.balanceValue}>{formatRupiah(user.balance)}</Text>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Menu utama</Text>
      </View>

      <View style={styles.featureGrid}>
        {features.map((feature, index) => (
          <Pressable
            key={feature.title}
            onPress={() => handleFeaturePress(feature.title)}
            style={({ pressed }: { pressed: boolean }) => [styles.featureCard, pressed && styles.pressed]}
          >
            <View style={styles.featureTopLine}>
              <Text style={styles.featureNumber}>{String(index + 1).padStart(2, '0')}</Text>
            </View>
            <Text style={styles.featureTitle}>{feature.title}</Text>
            <Text style={styles.featureDescription}>{feature.description}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.footer}>JasTipGo • Titip mudah, perjalanan nyaman.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  content: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 35 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
  brand: { color: '#5268B5', fontSize: 17, fontWeight: '900' },
  greeting: { color: '#272B27', fontSize: 24, fontWeight: '800', marginTop: 5 },
  logoutButton: { borderWidth: 1, borderColor: '#DDD9D1', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: '#FFFFFF' },
  logoutText: { color: '#6F625C', fontSize: 12, fontWeight: '700' },
  roleCard: { backgroundColor: '#99ACFF', borderRadius: 19, padding: 19, marginBottom: 13 },
  roleCardText: { marginBottom: 14 },
  smallLabel: { color: '#26345A', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  roleTitle: { color: '#26345A', fontSize: 23, fontWeight: '800', marginTop: 7 },
  roleDescription: { color: '#26345A', fontSize: 12, marginTop: 5, lineHeight: 18 },
  switchButton: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: 9, paddingHorizontal: 13, paddingVertical: 9 },
  switchButtonText: { color: '#5268B5', fontSize: 11, fontWeight: '800' },
  balanceCard: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 17, borderWidth: 1, borderColor: '#ECE9E3' },
  balanceLabel: { color: '#85817B', fontSize: 12, fontWeight: '600' },
  balanceValue: { color: '#252824', fontSize: 24, fontWeight: '900', marginTop: 6 },
  balanceNote: { color: '#A09B93', fontSize: 10, marginTop: 5 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 27, marginBottom: 13 },
  sectionTitle: { color: '#292D29', fontSize: 17, fontWeight: '800' },
  sectionCaption: { color: '#97928A', fontSize: 10 },
  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  featureCard: { width: '48%', flexGrow: 1, minHeight: 130, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECE9E3', borderRadius: 15, padding: 14 },
  featureTopLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  featureNumber: { color: '#B5B0A7', fontSize: 11, fontWeight: '800' },
  featureTitle: { color: '#2D332E', fontSize: 13, fontWeight: '800' },
  featureDescription: { color: '#8A867F', fontSize: 10, lineHeight: 15, marginTop: 5 },
  pressed: { opacity: 0.82 },
  footer: { textAlign: 'center', color: '#A09B93', fontSize: 10, marginTop: 26 },
});
