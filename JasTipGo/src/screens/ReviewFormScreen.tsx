import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AuthUser } from '../types/auth';
import { CustomerOrder } from '../types/order';
import { postApi } from '../services/api';

interface ReviewFormScreenProps {
  user: AuthUser;
  order: CustomerOrder;
  onBack: () => void;
  onSubmitted: () => void | Promise<void>;
}

interface AddReviewResponse {
  result: 'success' | 'error' | 'fail';
  id?: number;
  message?: string;
  Error?: string;
}

export default function ReviewFormScreen({
  user,
  order,
  onBack,
  onSubmitted,
}: ReviewFormScreenProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitReview = async () => {
    if (rating < 1 || rating > 5) {
      Alert.alert('Rating belum dipilih', 'Pilih rating dari 1 sampai 5 bintang.');
      return;
    }

    setIsSubmitting(true);
    Keyboard.dismiss();

    try {
      const response = await postApi<AddReviewResponse>('add_review.php', {
        order_id: order.id,
        reviewer_id: user.user_id,
        rating,
        comment: comment.trim(),
      });

      if (response.result !== 'success') {
        throw new Error(response.message || response.Error || 'Ulasan gagal dikirim.');
      }

      Alert.alert(
        'Ulasan berhasil dikirim',
        response.message || 'Terima kasih sudah memberikan ulasan untuk Jastiper.',
        [{ text: 'Selesai', onPress: () => void onSubmitted() }],
      );
    } catch (error) {
      Alert.alert(
        'Gagal mengirim ulasan',
        error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack} disabled={isSubmitting}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>Beri Ulasan</Text>
          <Text style={styles.subtitle}>Ceritakan pengalaman jastipmu</Text>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.orderCard}>
          <Text style={styles.eyebrow}>PESANAN SELESAI</Text>
          <Text style={styles.orderCode}>{order.order_code}</Text>
          <Text style={styles.tripName}>{order.trip_name}</Text>
          <Text style={styles.destination}>{order.destination}</Text>
          <View style={styles.divider} />
          <Text style={styles.jastiperLabel}>JASTIPER</Text>
          <Text style={styles.jastiperName}>{order.jastiper_name}</Text>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Bagaimana pengalamanmu?</Text>
          <Text style={styles.helperText}>Pilih bintang sesuai pengalaman selama menggunakan jasa Jastiper.</Text>

          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Pressable
                key={value}
                onPress={() => setRating(value)}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityLabel={`Beri ${value} bintang`}
                style={styles.starButton}
              >
                <Text style={[styles.star, value <= rating ? styles.starActive : styles.starInactive]}>
                  {value <= rating ? '★' : '☆'}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.ratingCaption}>
            {rating === 5 ? 'Sangat memuaskan' : rating === 4 ? 'Memuaskan' : rating === 3 ? 'Cukup' : rating === 2 ? 'Kurang memuaskan' : 'Tidak memuaskan'}
          </Text>

          <Text style={styles.inputLabel}>Komentar (opsional)</Text>
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="Tuliskan pengalamanmu selama proses jastip..."
            placeholderTextColor="#999FB2"
            multiline
            textAlignVertical="top"
            maxLength={500}
            editable={!isSubmitting}
            style={styles.commentInput}
          />
          <Text style={styles.characterCount}>{comment.length}/500</Text>

          <Pressable
            onPress={() => void submitReview()}
            disabled={isSubmitting}
            style={[styles.submitButton, isSubmitting && styles.disabledButton]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#26345A" />
            ) : (
              <Text style={styles.submitButtonText}>Kirim Ulasan</Text>
            )}
          </Pressable>
          <Pressable onPress={onBack} disabled={isSubmitting} style={styles.cancelButton}>
            <Text style={styles.cancelButtonText}>Nanti saja</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 15 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E7E9F3' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  titleWrap: { flex: 1, marginLeft: 12 },
  title: { color: '#252824', fontSize: 18, fontWeight: '900' },
  subtitle: { color: '#858A9A', fontSize: 10, marginTop: 3 },
  content: { paddingHorizontal: 18, paddingBottom: 36, gap: 14 },
  orderCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 17, borderWidth: 1, borderColor: '#E9EAF2' },
  eyebrow: { color: '#6679C5', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  orderCode: { color: '#292E3C', fontSize: 14, fontWeight: '900', marginTop: 7 },
  tripName: { color: '#48506A', fontSize: 12, fontWeight: '800', marginTop: 10 },
  destination: { color: '#9297A6', fontSize: 10, marginTop: 3 },
  divider: { height: 1, backgroundColor: '#EEF0F6', marginVertical: 13 },
  jastiperLabel: { color: '#9A9EAC', fontSize: 8, fontWeight: '900', letterSpacing: 0.9 },
  jastiperName: { color: '#303649', fontSize: 12, fontWeight: '800', marginTop: 4 },
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#E9EAF2' },
  sectionTitle: { color: '#292E3C', fontSize: 15, fontWeight: '900' },
  helperText: { color: '#858A9A', fontSize: 10, lineHeight: 16, marginTop: 6 },
  starRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 17, gap: 9 },
  starButton: { padding: 3 },
  star: { fontSize: 39 },
  starActive: { color: '#99ACFF' },
  starInactive: { color: '#D9DCE7' },
  ratingCaption: { color: '#596BAE', fontSize: 11, fontWeight: '800', textAlign: 'center', marginTop: 4, marginBottom: 20 },
  inputLabel: { color: '#444B60', fontSize: 10, fontWeight: '800', marginBottom: 7 },
  commentInput: { minHeight: 118, borderWidth: 1, borderColor: '#E2E5F0', borderRadius: 11, padding: 12, color: '#303649', fontSize: 11, backgroundColor: '#FBFBFE' },
  characterCount: { color: '#A1A5B2', fontSize: 9, textAlign: 'right', marginTop: 5 },
  submitButton: { backgroundColor: '#99ACFF', borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, marginTop: 18 },
  submitButtonText: { color: '#26345A', fontSize: 11, fontWeight: '900' },
  disabledButton: { opacity: 0.55 },
  cancelButton: { alignItems: 'center', paddingVertical: 12, marginTop: 3 },
  cancelButtonText: { color: '#747B91', fontSize: 10, fontWeight: '800' },
});
