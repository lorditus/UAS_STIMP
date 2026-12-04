import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AuthUser } from '../types/auth';
import { postApi } from '../services/api';
import { getImageUrl } from '../services/image';

interface ReviewItem {
  id: number;
  order_id: number;
  reviewer_id: number;
  reviewer_name: string;
  reviewer_photo: string | null;
  reviewed_user_id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  order_code: string;
}

interface ReviewsResponse {
  result: 'success' | 'error' | 'fail';
  message?: string;
  avg_rating?: number;
  total_reviews?: number;
  data?: ReviewItem[];
}

interface ReviewsScreenProps {
  user: AuthUser;
  onBack: () => void;
}

export default function ReviewsScreen({ user, onBack }: ReviewsScreenProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [average, setAverage] = useState(0);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadReviews = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await postApi<ReviewsResponse>('get_reviews.php', {
        jastiper_id: user.user_id,
      });
      if (response.result !== 'success') {
        throw new Error(response.message || 'Ulasan belum berhasil dimuat.');
      }
      setReviews(response.data || []);
      setAverage(Number(response.avg_rating || 0));
      setTotal(Number(response.total_reviews || 0));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat ulasan.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user.user_id]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>Ulasan Saya</Text>
          <Text style={styles.subtitle}>Penilaian dari para penitip</Text>
        </View>
        <Pressable style={styles.refreshButton} onPress={() => void loadReviews(true)}>
          <Text style={styles.refreshText}>Muat ulang</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#99ACFF" />
          <Text style={styles.stateText}>Memuat ulasan...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Text style={styles.errorTitle}>Ulasan tidak dapat dimuat</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <Pressable style={styles.retryButton} onPress={() => void loadReviews()}>
            <Text style={styles.retryText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void loadReviews(true)} />}
          contentContainerStyle={styles.content}
        >
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>RATING KESELURUHAN</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.average}>{average.toFixed(1)}</Text>
              <View style={styles.summaryDetails}>
                <Text style={styles.stars}>{renderStars(Math.round(average))}</Text>
                <Text style={styles.totalText}>{total} ulasan dari penitip</Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Semua Ulasan</Text>
            <Text style={styles.sectionCount}>{total} ulasan</Text>
          </View>

          {reviews.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>☆</Text>
              <Text style={styles.emptyTitle}>Belum ada ulasan</Text>
              <Text style={styles.emptyText}>Ulasan dari penitip akan muncul di sini setelah pesanan selesai dan mereka memberikan penilaian.</Text>
            </View>
          ) : (
            reviews.map((review) => {
              const photoUrl = getImageUrl(review.reviewer_photo);
              const initial = (review.reviewer_name || 'P').trim().charAt(0).toUpperCase();
              return (
                <View key={review.id} style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    {photoUrl ? (
                      <Image source={{ uri: photoUrl }} style={styles.avatar} />
                    ) : (
                      <View style={styles.avatarPlaceholder}>
                        <Text style={styles.avatarInitial}>{initial}</Text>
                      </View>
                    )}
                    <View style={styles.reviewerInfo}>
                      <Text style={styles.reviewerName}>{review.reviewer_name}</Text>
                      <Text style={styles.reviewDate}>{formatDate(review.created_at)}</Text>
                    </View>
                    <View style={styles.ratingPill}>
                      <Text style={styles.ratingPillText}>★ {review.rating}/5</Text>
                    </View>
                  </View>
                  <Text style={styles.reviewStars}>{renderStars(review.rating)}</Text>
                  <Text style={styles.comment}>
                    {review.comment?.trim() ? review.comment : 'Penitip tidak menambahkan komentar.'}
                  </Text>
                  <View style={styles.orderInfo}>
                    <Text style={styles.orderInfoLabel}>PESANAN</Text>
                    <Text style={styles.orderInfoCode}>{review.order_code}</Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

function renderStars(rating: number) {
  return `${'★'.repeat(Math.max(0, Math.min(5, rating)))}${'☆'.repeat(5 - Math.max(0, Math.min(5, rating)))}`;
}

function formatDate(value: string) {
  if (!value) return '-';
  const parsed = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 15 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E7E9F3' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  titleWrap: { flex: 1, marginLeft: 12 },
  title: { color: '#252824', fontSize: 18, fontWeight: '900' },
  subtitle: { color: '#858A9A', fontSize: 10, marginTop: 3 },
  refreshButton: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4E7F1', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8 },
  refreshText: { color: '#596BAE', fontSize: 9, fontWeight: '800' },
  content: { paddingHorizontal: 18, paddingBottom: 36 },
  summaryCard: { backgroundColor: '#99ACFF', borderRadius: 17, padding: 18 },
  summaryLabel: { color: '#26345A', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 13 },
  average: { color: '#26345A', fontSize: 37, fontWeight: '900' },
  summaryDetails: { gap: 4 },
  stars: { color: '#354778', fontSize: 19, letterSpacing: 1 },
  totalText: { color: '#354778', fontSize: 10, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 11 },
  sectionTitle: { color: '#292E3C', fontSize: 15, fontWeight: '900' },
  sectionCount: { color: '#858A9A', fontSize: 9, fontWeight: '700' },
  reviewCard: { backgroundColor: '#FFFFFF', borderRadius: 15, padding: 15, borderWidth: 1, borderColor: '#E9EAF2', marginBottom: 10 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#EEF0FA' },
  avatarPlaceholder: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#E8ECFF', alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: '#5268B5', fontSize: 14, fontWeight: '900' },
  reviewerInfo: { flex: 1 },
  reviewerName: { color: '#303649', fontSize: 11, fontWeight: '900' },
  reviewDate: { color: '#9A9EAC', fontSize: 9, marginTop: 3 },
  ratingPill: { backgroundColor: '#EEF1FF', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  ratingPillText: { color: '#5268B5', fontSize: 9, fontWeight: '900' },
  reviewStars: { color: '#6579C8', fontSize: 14, letterSpacing: 1, marginTop: 12 },
  comment: { color: '#555C70', fontSize: 11, lineHeight: 17, marginTop: 7 },
  orderInfo: { borderTopWidth: 1, borderTopColor: '#F0F1F6', marginTop: 12, paddingTop: 9, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderInfoLabel: { color: '#A1A5B2', fontSize: 8, fontWeight: '900', letterSpacing: 0.7 },
  orderInfoCode: { color: '#7E8497', fontSize: 9, fontWeight: '800' },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#E9EAF2', padding: 25, alignItems: 'center' },
  emptyIcon: { color: '#99ACFF', fontSize: 38 },
  emptyTitle: { color: '#303649', fontSize: 14, fontWeight: '900', marginTop: 5 },
  emptyText: { color: '#8A8FA0', fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 7 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 },
  stateText: { color: '#858A9A', fontSize: 11, textAlign: 'center', lineHeight: 17, marginTop: 8 },
  errorTitle: { color: '#343A45', fontSize: 15, fontWeight: '900' },
  retryButton: { backgroundColor: '#99ACFF', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11, marginTop: 14 },
  retryText: { color: '#26345A', fontSize: 10, fontWeight: '900' },
});
