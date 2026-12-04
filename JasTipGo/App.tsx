import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import HomeScreen from './src/screens/HomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import CatalogScreen from './src/screens/CatalogScreen';
import ProductDetailScreen from './src/screens/ProductDetailScreen';
import FavoritesScreen from './src/screens/FavoritesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import CartScreen from './src/screens/CartScreen';
import WalletScreen from './src/screens/WalletScreen';
import TripsScreen from './src/screens/TripsScreen';
import ProductsScreen from './src/screens/ProductsScreen';
import TripFormScreen from './src/screens/TripFormScreen';
import TripDetailScreen from './src/screens/TripDetailScreen';
import ProductFormScreen from './src/screens/ProductFormScreen';
import TripSummaryScreen from './src/screens/TripSummaryScreen';
import RequestsScreen from './src/screens/RequestsScreen';
import RequestCreateScreen from './src/screens/RequestCreateScreen';
import OrdersScreen from './src/screens/OrdersScreen';
import CheckinScreen from './src/screens/CheckinScreen';
import { UserRole } from './src/types/auth';
import type { CatalogProduct } from './src/types/catalog';

type AppPage =
  | 'home'
  | 'catalog'
  | 'productDetail'
  | 'favorites'
  | 'profile'
  | 'cart'
  | 'wallet'
  | 'trips'
  | 'products'
  | 'tripForm'
  | 'tripDetail'
  | 'productForm'
  | 'tripSummary'
  | 'requests'
  | 'requestCreate'
  | 'orders'
  | 'checkin';

function AppContent() {
  const [showRegister, setShowRegister] = useState(false);
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [selectedCatalogProduct, setSelectedCatalogProduct] = useState<CatalogProduct | null>(null);
  const [productDetailReturnPage, setProductDetailReturnPage] = useState<'catalog' | 'favorites'>('catalog');
  const [selectedTripId, setSelectedTripId] = useState<number | null>(null);
  const [summaryTripId, setSummaryTripId] = useState<number | null>(null);
  const [productReturnPage, setProductReturnPage] = useState<'tripDetail' | 'products'>('tripDetail');
  const { user, isLoading, signIn, signUp, signOut, changeRole, updateBalance, updateUserProfile } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#5268B5" />
      </View>
    );
  }

  if (user) {
    if (activePage === 'catalog') {
      return (
        <CatalogScreen
          user={user}
          onBack={() => setActivePage('home')}
          onSelectProduct={(product) => {
            // Katalog mengirim objek produk. Simpan ID numerik dan datanya
            // secara terpisah agar product_id tidak terkirim sebagai object/NaN.
            const productId = Number(product?.id);
            if (!Number.isInteger(productId) || productId <= 0) {
              return;
            }
            setSelectedProductId(productId);
            setSelectedCatalogProduct(product);
            setProductDetailReturnPage('catalog');
            setActivePage('productDetail');
          }}
        />
      );
    }

    if (activePage === 'productDetail' && selectedProductId !== null) {
      return (
        <ProductDetailScreen
          user={user}
          productId={selectedProductId}
          initialProduct={selectedCatalogProduct}
          onBack={() => {
            setSelectedCatalogProduct(null);
            setActivePage(productDetailReturnPage);
          }}
        />
      );
    }

    if (activePage === 'favorites') {
      return (
        <FavoritesScreen
          user={user}
          onBack={() => setActivePage('home')}
          onSelectProduct={(product) => {
            const productId = Number(product?.id);
            if (!Number.isInteger(productId) || productId <= 0) return;
            setSelectedProductId(productId);
            setSelectedCatalogProduct(product);
            setProductDetailReturnPage('favorites');
            setActivePage('productDetail');
          }}
        />
      );
    }

    if (activePage === 'profile') {
      return (
        <ProfileScreen
          user={user}
          onBack={() => setActivePage('home')}
          onUserUpdated={updateUserProfile}
        />
      );
    }

    if (activePage === 'cart') {
      return (
        <CartScreen
          user={user}
          onBack={() => setActivePage('home')}
          onBalanceChange={updateBalance}
        />
      );
    }

    if (activePage === 'wallet') {
      return (
        <WalletScreen
          user={user}
          onBack={() => setActivePage('home')}
          onBalanceChange={updateBalance}
        />
      );
    }

    if (activePage === 'trips') {
      return (
        <TripsScreen
          user={user}
          onBack={() => setActivePage('home')}
          onCreateTrip={() => {
            setSelectedTripId(null);
            setActivePage('tripForm');
          }}
          onOpenTrip={(tripId) => {
            setSelectedTripId(tripId);
            setActivePage('tripDetail');
          }}
        />
      );
    }

    if (activePage === 'products') {
      return (
        <ProductsScreen
          user={user}
          onBack={() => setActivePage('home')}
          onOpenTrips={() => setActivePage('trips')}
          onAddProduct={(tripId) => {
            setSelectedTripId(tripId);
            setSelectedProductId(null);
            setProductReturnPage('products');
            setActivePage('productForm');
          }}
          onEditProduct={(tripId, productId) => {
            setSelectedTripId(tripId);
            setSelectedProductId(productId);
            setProductReturnPage('products');
            setActivePage('productForm');
          }}
        />
      );
    }

    if (activePage === 'tripForm') {
      return (
        <TripFormScreen
          user={user}
          tripId={selectedTripId}
          onBack={() => setActivePage(selectedTripId !== null ? 'tripDetail' : 'trips')}
          onSaved={() => setActivePage(selectedTripId !== null ? 'tripDetail' : 'trips')}
        />
      );
    }

    if (activePage === 'tripDetail' && selectedTripId !== null) {
      return (
        <TripDetailScreen
          user={user}
          tripId={selectedTripId}
          onBack={() => setActivePage('trips')}
          onEditTrip={(tripId) => {
            setSelectedTripId(tripId);
            setActivePage('tripForm');
          }}
          onAddProduct={(tripId) => {
            setProductReturnPage('tripDetail');
            setSelectedTripId(tripId);
            setSelectedProductId(null);
            setActivePage('productForm');
          }}
          onEditProduct={(tripId, productId) => {
            setProductReturnPage('tripDetail');
            setSelectedTripId(tripId);
            setSelectedProductId(productId);
            setActivePage('productForm');
          }}
          onOpenSummary={(tripId) => {
            setSummaryTripId(tripId);
            setActivePage('tripSummary');
          }}
        />
      );
    }

    if (activePage === 'productForm' && selectedTripId !== null) {
      return (
        <ProductFormScreen
          user={user}
          tripId={selectedTripId}
          productId={selectedProductId}
          onBack={() => setActivePage(productReturnPage)}
          onSaved={() => {
            setSelectedProductId(null);
            setActivePage(productReturnPage);
          }}
        />
      );
    }

    if (activePage === 'tripSummary') {
      return (
        <TripSummaryScreen
          user={user}
          tripId={summaryTripId}
          onBack={() => setActivePage(summaryTripId !== null ? 'tripDetail' : 'home')}
        />
      );
    }

    if (activePage === 'requests') {
      return (
        <RequestsScreen
          user={user}
          role={user.active_role}
          onBack={() => setActivePage('home')}
          onCreateRequest={() => setActivePage('requestCreate')}
        />
      );
    }

    if (activePage === 'requestCreate') {
      return (
        <RequestCreateScreen
          user={user}
          onBack={() => setActivePage('requests')}
          onSaved={() => setActivePage('requests')}
        />
      );
    }

    if (activePage === 'orders') {
      return (
        <OrdersScreen
          user={user}
          role={user.active_role}
          onBack={() => setActivePage('home')}
          onBalanceChange={updateBalance}
        />
      );
    }

    if (activePage === 'checkin') {
      return (
        <CheckinScreen
          user={user}
          onBack={() => setActivePage('home')}
          onOpenTrips={() => setActivePage('trips')}
        />
      );
    }

    return (
      <HomeScreen
        user={user}
        onChangeRole={changeRole}
        onLogout={async () => {
          await signOut();
          setActivePage('home');
          setSelectedProductId(null);
          setSelectedTripId(null);
          setSummaryTripId(null);
          setProductReturnPage('tripDetail');
        }}
        onOpenCatalog={() => setActivePage('catalog')}
        onOpenProfile={() => setActivePage('profile')}
        onOpenFavorites={() => setActivePage('favorites')}
        onOpenCart={() => setActivePage('cart')}
        onOpenWallet={() => setActivePage('wallet')}
        onOpenTrips={() => {
          setSelectedTripId(null);
          setActivePage('trips');
        }}
        onOpenProducts={() => setActivePage('products')}
        onOpenTripSummary={() => {
          setSelectedTripId(null);
          setSummaryTripId(null);
          setProductReturnPage('tripDetail');
          setActivePage('tripSummary');
        }}
        onOpenRequests={() => setActivePage('requests')}
        onOpenOrders={() => setActivePage('orders')}
        onOpenLiveTrip={() => setActivePage('checkin')}
      />
    );
  }

  if (showRegister) {
    return (
      <RegisterScreen
        onOpenLogin={() => setShowRegister(false)}
        onRegister={(
          name: string,
          email: string,
          password: string,
          phone: string,
          role: UserRole,
        ) => signUp({ name, email, password, phone, role })}
      />
    );
  }

  return (
    <LoginScreen
      onLogin={signIn}
      onOpenRegister={() => setShowRegister(true)}
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F3EF" />
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <AppContent />
      </KeyboardAvoidingView>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: { flex: 1 },
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F3EF',
  },
});
