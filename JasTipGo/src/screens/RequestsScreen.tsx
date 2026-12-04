import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AuthUser, UserRole } from '../types/auth';
import {
  ProductRequest,
  RequestActionResponse,
  RequestCategory,
  RequestListResponse,
  RequestStatus,
} from '../types/request';
import { postApi } from '../services/api';
import { formatRupiah } from './TripsScreen';
import { formatPriceInput, parsePriceInput } from '../utils/currency';

interface RequestsScreenProps {
  user: AuthUser;
  role: UserRole;
  onBack: () => void;
  onCreateRequest: () => void;
}

type RequestFilter = 'all' | RequestStatus;

const filters: Array<{ label: string; value: RequestFilter }> = [
  { label: 'Semua', value: 'all' },
  { label: 'Menunggu', value: 'pending' },
  { label: 'Disetujui', value: 'approved' },
  { label: 'Ditolak', value: 'rejected' },
];

export default function RequestsScreen({ user, role, onBack, onCreateRequest }: RequestsScreenProps) {
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [categories, setCategories] = useState<RequestCategory[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<RequestFilter>('all');
  const [expandedRequestId, setExpandedRequestId] = useState<number | null>(null);
  const [approvedQty, setApprovedQty] = useState('1');
  const [approvedPrice, setApprovedPrice] = useState('');
  const [responseNote, setResponseNote] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyRequestId, setBusyRequestId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const isJastiper = role === 'jastiper';

  const loadRequests = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const params: Record<string, string | number> = isJastiper
        ? { jastiper_id: user.user_id }
        : { user_id: user.user_id };
      if (selectedFilter !== 'all') params.status = selectedFilter;

      const result = await postApi<RequestListResponse>('get_requests.php', params);
      if (result.result !== 'success') {
        throw new Error(result.message || result.Error || 'Daftar request gagal dimuat.');
      }
      setRequests(result.data || []);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat request.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [isJastiper, selectedFilter, user.user_id]);

  const loadCategories = useCallback(async () => {
    if (!isJastiper) return;
    try {
      const result = await postApi<{ result: string; data?: RequestCategory[]; message?: string }>('get_categories.php');
      if (result.result === 'success') setCategories(result.data || []);
    } catch (error) {
      console.warn('Kategori request tidak dapat dimuat:', error);
    }
  }, [isJastiper]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const visibleRequests = useMemo(() => requests, [requests]);

  const openApprovalForm = (request: ProductRequest) => {
    setExpandedRequestId((current) => current === request.id ? null : request.id);
    setApprovedQty(String(request.requested_qty || 1));
    setApprovedPrice(request.approved_price ? formatPriceInput(request.approved_price) : '');
    setResponseNote('');
    setSelectedCategoryIds([]);
  };

  const toggleCategory = (categoryId: number) => {
    setSelectedCategoryIds((current) =>
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId],
    );
  };

  const processRequest = async (request: ProductRequest, action: 'approved' | 'rejected') => {
    const quantity = Number(approvedQty.replace(/[^0-9]/g, ''));
    const price = parsePriceInput(approvedPrice);

    if (action === 'approved') {
      if (!Number.isInteger(quantity) || quantity <= 0) {
        Alert.alert('Stok belum valid', 'Masukkan stok lebih dari 0 untuk menyetujui request.');
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        Alert.alert('Harga belum valid', 'Masukkan harga barang lebih dari Rp 0.');
        return;
      }
    }

    const confirmMessage = action === 'approved'
      ? `Barang akan dibuat dan langsung ditampilkan di katalog dengan stok ${quantity} dan harga ${formatRupiah(price)}.`
      : 'Request ini akan ditolak dan tidak ditampilkan di katalog.';

    Alert.alert(
      action === 'approved' ? 'Setujui request?' : 'Tolak request?',
      confirmMessage,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: action === 'approved' ? 'Setujui' : 'Tolak',
          style: action === 'rejected' ? 'destructive' : 'default',
          onPress: () => void submitRequestAction(request, action, quantity, price),
        },
      ],
    );
  };

  const submitRequestAction = async (
    request: ProductRequest,
    action: 'approved' | 'rejected',
    quantity: number,
    price: number,
  ) => {
    setBusyRequestId(request.id);
    try {
      const result = await postApi<RequestActionResponse>('acc_request.php', {
        request_id: request.id,
        action,
        approved_qty: action === 'approved' ? quantity : undefined,
        approved_price: action === 'approved' ? price : undefined,
        response: responseNote.trim(),
        category_ids: action === 'approved' ? JSON.stringify(selectedCategoryIds) : undefined,
      });
      if (result.result !== 'success') {
        throw new Error(result.message || result.Error || 'Request gagal diproses.');
      }
      setExpandedRequestId(null);
      Alert.alert(
        action === 'approved' ? 'Request disetujui' : 'Request ditolak',
        result.message || (action === 'approved'
          ? 'Barang berhasil ditambahkan ke katalog.'
          : 'Request berhasil ditolak.'),
      );
      await loadRequests(true);
    } catch (error) {
      Alert.alert('Gagal memproses request', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setBusyRequestId(null);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Text style={styles.topTitle}>{isJastiper ? 'Request Masuk' : 'Request Saya'}</Text>
        </View>
        {!isJastiper ? (
          <Pressable style={styles.addButton} onPress={onCreateRequest}>
            <Text style={styles.addButtonText}>+ Request</Text>
          </Pressable>
        ) : null}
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
          <Text style={styles.stateText}>Memuat daftar request...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Text style={styles.errorTitle}>Request tidak dapat dimuat</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <Pressable style={styles.primaryButton} onPress={() => void loadRequests()}>
            <Text style={styles.primaryButtonText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void loadRequests(true)} />}
          contentContainerStyle={styles.listContent}
        >
          {visibleRequests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Belum ada request</Text>
              <Text style={styles.emptyText}>
                {isJastiper
                  ? 'Request dari penitip akan muncul di halaman ini.'
                  : 'Kamu belum mengajukan barang untuk Open Trip mana pun.'}
              </Text>
              {!isJastiper ? (
                <Pressable style={styles.primaryButton} onPress={onCreateRequest}>
                  <Text style={styles.primaryButtonText}>Buat Request Barang</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            visibleRequests.map((request) => {
              const isExpanded = expandedRequestId === request.id;
              const isBusy = busyRequestId === request.id;
              return (
                <View key={request.id} style={styles.requestCard}>
                  <View style={styles.cardHeader}>
                    <View style={styles.cardTitleWrap}>
                      <Text style={styles.productName}>{request.product_name}</Text>
                      <Text style={styles.tripName}>{request.trip_name} • {request.destination}</Text>
                    </View>
                    <RequestStatusBadge status={request.status} />
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaText}>{isJastiper ? `Pemohon: ${request.requester_name}` : `Jumlah diminta: ${request.requested_qty}`}</Text>
                    <Text style={styles.metaText}>{formatDate(request.created_at)}</Text>
                  </View>
                  {request.description ? <Text style={styles.description}>{request.description}</Text> : null}

                  {request.status === 'approved' ? (
                    <View style={styles.responseBox}>
                      <Text style={styles.responseTitle}>Request disetujui</Text>
                      <Text style={styles.responseText}>
                        Stok: {request.approved_qty ?? '-'} • Harga: {request.approved_price !== null ? formatRupiah(request.approved_price) : '-'}
                      </Text>
                      {request.response ? <Text style={styles.responseText}>{request.response}</Text> : null}
                      <Text style={styles.catalogNote}>Barang sudah dibuat dan ditampilkan di katalog.</Text>
                    </View>
                  ) : null}

                  {request.status === 'rejected' ? (
                    <View style={styles.rejectedBox}>
                      <Text style={styles.responseTitle}>Alasan / tanggapan jastiper</Text>
                      <Text style={styles.responseText}>{request.response || 'Tidak ada catatan.'}</Text>
                    </View>
                  ) : null}

                  {isJastiper && request.status === 'pending' ? (
                    <>
                      <Pressable style={styles.reviewButton} onPress={() => openApprovalForm(request)}>
                        <Text style={styles.reviewButtonText}>{isExpanded ? 'Tutup peninjauan' : 'Tinjau request'}</Text>
                      </Pressable>
                      {isExpanded ? (
                        <View style={styles.approvalForm}>
                          <Text style={styles.formTitle}>Persetujuan barang</Text>
                          <Text style={styles.fieldLabel}>STOK YANG DISEDIAKAN</Text>
                          <TextInput
                            value={approvedQty}
                            onChangeText={(value: string) => setApprovedQty(value.replace(/[^0-9]/g, ''))}
                            keyboardType="number-pad"
                            style={styles.input}
                            placeholder="Jumlah stok"
                            placeholderTextColor="#A6A198"
                          />
                          <Text style={styles.fieldLabel}>HARGA BARANG (RP)</Text>
                          <TextInput
                            value={approvedPrice}
                            onChangeText={(value: string) => setApprovedPrice(formatPriceInput(value))}
                            keyboardType="number-pad"
                            style={styles.input}
                            placeholder="Contoh: 150.000"
                            placeholderTextColor="#A6A198"
                          />
                          {categories.length > 0 ? (
                            <>
                              <Text style={styles.fieldLabel}>KATEGORI (BOLEH LEBIH DARI SATU)</Text>
                              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryViewport} contentContainerStyle={styles.categoryWrap}>
                                {categories.map((category) => {
                                  const selected = selectedCategoryIds.includes(category.id);
                                  return (
                                    <Pressable
                                      key={category.id}
                                      onPress={() => toggleCategory(category.id)}
                                      style={[styles.categoryChip, selected && styles.categoryChipActive]}
                                    >
                                      <Text style={[styles.categoryText, selected && styles.categoryTextActive]}>
                                        {category.category_name}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            </>
                          ) : null}
                          <Text style={styles.fieldLabel}>CATATAN UNTUK PENITIP (OPSIONAL)</Text>
                          <TextInput
                            value={responseNote}
                            onChangeText={setResponseNote}
                            style={[styles.input, styles.noteInput]}
                            multiline
                            textAlignVertical="top"
                            placeholder="Tulis tanggapan atau informasi tambahan"
                            placeholderTextColor="#A6A198"
                          />
                          <View style={styles.actionRow}>
                            <Pressable
                              disabled={isBusy}
                              onPress={() => void processRequest(request, 'rejected')}
                              style={[styles.rejectButton, isBusy && styles.disabledButton]}
                            >
                              <Text style={styles.rejectButtonText}>Tolak</Text>
                            </Pressable>
                            <Pressable
                              disabled={isBusy}
                              onPress={() => void processRequest(request, 'approved')}
                              style={[styles.approveButton, isBusy && styles.disabledButton]}
                            >
                              {isBusy ? <ActivityIndicator color="#26345A" /> : <Text style={styles.approveButtonText}>Setujui & Tampilkan</Text>}
                            </Pressable>
                          </View>
                        </View>
                      ) : null}
                    </>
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

function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const labels: Record<RequestStatus, string> = {
    pending: 'Menunggu',
    approved: 'Disetujui',
    rejected: 'Ditolak',
  };
  const badgeStyle = status === 'approved'
    ? styles.statusApproved
    : status === 'rejected'
      ? styles.statusRejected
      : styles.statusPending;
  return (
    <View style={[styles.statusBadge, badgeStyle]}>
      <Text style={styles.statusBadgeText}>{labels[status]}</Text>
    </View>
  );
}

function formatDate(value: string) {
  if (!value) return '-';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 15 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  topTitleWrap: { flex: 1, marginLeft: 12 },
  topTitle: { color: '#252824', fontSize: 18, fontWeight: '900' },
  topSubtitle: { color: '#8A867E', fontSize: 10, marginTop: 3 },
  addButton: { backgroundColor: '#99ACFF', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  addButtonText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
  filterViewport: { height: 44, flexGrow: 0, flexShrink: 0 },
  filterRow: { paddingHorizontal: 18, alignItems: 'center', gap: 7 },
  filterChip: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E4DD', borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8 },
  filterChipActive: { backgroundColor: '#99ACFF', borderColor: '#99ACFF' },
  filterText: { color: '#77736C', fontSize: 10, fontWeight: '700' },
  filterTextActive: { color: '#26345A' },
  listContent: { paddingHorizontal: 18, paddingBottom: 38, gap: 11 },
  requestCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#EAE7E0', padding: 15 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardTitleWrap: { flex: 1 },
  productName: { color: '#292F29', fontSize: 14, fontWeight: '900' },
  tripName: { color: '#8B867D', fontSize: 10, marginTop: 5 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  statusPending: { backgroundColor: '#F8F1E4' },
  statusApproved: { backgroundColor: '#EEF1FF' },
  statusRejected: { backgroundColor: '#F8ECEA' },
  statusBadgeText: { color: '#675B43', fontSize: 9, fontWeight: '900' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderColor: '#F0EDE7', marginTop: 12, paddingTop: 10 },
  metaText: { color: '#8B867D', fontSize: 9, flexShrink: 1 },
  description: { color: '#535A52', fontSize: 10, lineHeight: 16, marginTop: 10 },
  responseBox: { backgroundColor: '#EEF1FF', borderRadius: 10, padding: 11, marginTop: 12 },
  rejectedBox: { backgroundColor: '#FAF0EE', borderRadius: 10, padding: 11, marginTop: 12 },
  responseTitle: { color: '#5268B5', fontSize: 10, fontWeight: '900' },
  responseText: { color: '#6D746C', fontSize: 9, lineHeight: 15, marginTop: 5 },
  catalogNote: { color: '#5268B5', fontSize: 9, fontWeight: '800', marginTop: 7 },
  reviewButton: { alignSelf: 'flex-start', backgroundColor: '#99ACFF', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 9, marginTop: 12 },
  reviewButtonText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
  approvalForm: { borderTopWidth: 1, borderColor: '#F0EDE7', marginTop: 13, paddingTop: 13 },
  formTitle: { color: '#2E352F', fontSize: 12, fontWeight: '900', marginBottom: 4 },
  fieldLabel: { color: '#79746C', fontSize: 8, fontWeight: '900', letterSpacing: 0.7, marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: '#FBFAF7', borderWidth: 1, borderColor: '#E5E1D9', borderRadius: 9, paddingHorizontal: 11, paddingVertical: 10, color: '#343A34', fontSize: 11 },
  noteInput: { minHeight: 68, textAlignVertical: 'top' },
  categoryViewport: { height: 40, flexGrow: 0, flexShrink: 0 },
  categoryWrap: { alignItems: 'center', gap: 7, paddingRight: 4 },
  categoryChip: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4E0D8', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 7 },
  categoryChipActive: { backgroundColor: '#99ACFF', borderColor: '#99ACFF' },
  categoryText: { color: '#726D65', fontSize: 9, fontWeight: '700' },
  categoryTextActive: { color: '#26345A' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  rejectButton: { borderWidth: 1, borderColor: '#C9A8A2', paddingVertical: 11, paddingHorizontal: 16, borderRadius: 9 },
  rejectButtonText: { color: '#9A4F45', fontSize: 10, fontWeight: '900' },
  approveButton: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#99ACFF', paddingVertical: 11, borderRadius: 9 },
  approveButtonText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
  disabledButton: { opacity: 0.5 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#EAE7E0', padding: 24, alignItems: 'center', marginTop: 12 },
  emptyTitle: { color: '#252824', fontSize: 15, fontWeight: '900' },
  emptyText: { color: '#8B867D', fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 7, marginBottom: 14 },
  primaryButton: { backgroundColor: '#99ACFF', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11, marginTop: 14 },
  primaryButtonText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 },
  stateText: { color: '#858078', fontSize: 11, textAlign: 'center', lineHeight: 17, marginTop: 8 },
  errorTitle: { color: '#343A34', fontSize: 15, fontWeight: '900' },
});
