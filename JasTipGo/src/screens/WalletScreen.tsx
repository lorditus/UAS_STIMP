import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AuthUser } from '../types/auth';
import { TopUpResponse, WalletHistoryResponse, WalletTransaction } from '../types/wallet';
import { postApi } from '../services/api';
import { formatPriceInput, formatRupiah, parsePriceInput } from '../utils/currency';

interface WalletScreenProps {
  user: AuthUser;
  onBack: () => void;
  onBalanceChange: (balance: number) => Promise<void> | void;
}

const topUpOptions = [50000, 100000, 200000, 500000];

export default function WalletScreen({ user, onBack, onBalanceChange }: WalletScreenProps) {
  const [balance, setBalance] = useState(Number(user.balance) || 0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [amount, setAmount] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isTopUpBusy, setIsTopUpBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadWallet = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await postApi<WalletHistoryResponse>('get_wallet_history.php', {
        user_id: user.user_id,
      });

      if (response.result !== 'success') {
        throw new Error(response.message || 'Data saldo gagal dimuat.');
      }

      const currentBalance = Number(response.balance || 0);
      setBalance(currentBalance);
      setTransactions(response.transactions || []);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, [user.user_id]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  const submitTopUp = async () => {
    const numericAmount = parsePriceInput(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      Alert.alert('Nominal belum valid', 'Masukkan nominal top up lebih dari Rp 0.');
      return;
    }

    if (isTopUpBusy) return;
    setIsTopUpBusy(true);

    try {
      const response = await postApi<TopUpResponse>('topup_saldo.php', {
        user_id: user.user_id,
        amount: numericAmount,
      });

      if (response.result !== 'success') {
        throw new Error(response.message || 'Top up gagal.');
      }

      const newBalance = Number(response.balance ?? balance + numericAmount);
      setBalance(newBalance);
      setAmount('');
      await onBalanceChange(newBalance);
      await loadWallet(false);
      Alert.alert('Top up berhasil', `${response.message || 'Saldo berhasil ditambahkan.'}\nSaldo sekarang: ${formatRupiah(newBalance)}`);
    } catch (error) {
      Alert.alert('Top up gagal', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setIsTopUpBusy(false);
    }
  };

  const confirmTopUp = () => {
    const numericAmount = parsePriceInput(amount);
    if (!numericAmount || numericAmount <= 0) {
      Alert.alert('Nominal belum valid', 'Masukkan nominal top up lebih dari Rp 0.');
      return;
    }

    Alert.alert('Konfirmasi top up', `Tambahkan saldo sebesar ${formatRupiah(numericAmount)}?`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Top up sekarang', onPress: () => void submitTopUp() },
    ]);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerTextWrap}>
          <Text style={styles.topTitle}>Saldo & Riwayat</Text>
        </View>
        <Pressable onPress={() => void loadWallet()} style={styles.refreshButton}>
          <Text style={styles.refreshText}>Muat ulang</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#5268B5" />
          <Text style={styles.mutedText}>Memuat informasi saldo...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
              <Pressable onPress={() => void loadWallet()}>
                <Text style={styles.tryAgainText}>Coba lagi</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>SALDO TERSEDIA</Text>
            <Text style={styles.balanceValue}>{formatRupiah(balance)}</Text>
          </View>

          <View style={styles.topUpCard}>
            <Text style={styles.sectionTitle}>Top up saldo</Text>
            <Text style={styles.sectionDescription}>Masukkan nominal yang ingin ditambahkan ke saldo.</Text>

            <View style={styles.optionGrid}>
              {topUpOptions.map((option) => (
                <Pressable
                  key={option}
                  onPress={() => setAmount(formatPriceInput(option))}
                  style={[styles.optionButton, parsePriceInput(amount) === option && styles.optionSelected]}
                >
                  <Text style={[styles.optionText, parsePriceInput(amount) === option && styles.optionTextSelected]}>
                    {formatCompactRupiah(option)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.inputLabel}>Nominal lainnya (Rupiah)</Text>
            <TextInput
              value={amount}
              onChangeText={(value) => setAmount(formatPriceInput(value))}
              placeholder="Contoh: 150.000"
              placeholderTextColor="#A7A39A"
              keyboardType="number-pad"
              style={styles.amountInput}
              editable={!isTopUpBusy}
            />
            <Pressable
              onPress={confirmTopUp}
              disabled={isTopUpBusy}
              style={[styles.topUpButton, isTopUpBusy && styles.disabledButton]}
            >
              {isTopUpBusy ? (
                <ActivityIndicator color="#26345A" />
              ) : (
                <Text style={styles.topUpButtonText}>Tambah Saldo</Text>
              )}
            </Pressable>
          </View>

          <View style={styles.historyHeader}>
            <View>
              <Text style={styles.sectionTitle}>Riwayat transaksi</Text>
            </View>
            <Text style={styles.historyCount}>{transactions.length} transaksi</Text>
          </View>

          {transactions.length === 0 ? (
            <View style={styles.emptyHistory}>
              <Text style={styles.emptyTitle}>Belum ada transaksi</Text>
              <Text style={styles.mutedText}>Riwayat transaksi akan muncul di sini.</Text>
            </View>
          ) : (
            transactions.map((transaction) => (
              <TransactionRow key={transaction.id} transaction={transaction} />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

function TransactionRow({ transaction }: { transaction: WalletTransaction }) {
  const isIncoming = transaction.direction === 'in';
  const titleMap: Record<string, string> = {
    topup: 'Top up saldo',
    purchase: 'Pembayaran pesanan',
    trip_income: 'Pendapatan pesanan',
    refund: 'Pengembalian dana',
  };

  return (
    <View style={styles.transactionCard}>
      <View style={[styles.transactionIcon, isIncoming ? styles.incomingIcon : styles.outgoingIcon]}>
        <Text style={[styles.transactionIconText, isIncoming ? styles.incomingText : styles.outgoingText]}>
          {isIncoming ? '+' : '−'}
        </Text>
      </View>
      <View style={styles.transactionInfo}>
        <Text style={styles.transactionTitle}>{titleMap[transaction.transaction_type] || transaction.transaction_type}</Text>
        <Text style={styles.transactionDescription} numberOfLines={2}>
          {transaction.description || 'Transaksi JasTipGo'}
        </Text>
        <Text style={styles.transactionDate}>{formatDate(transaction.created_at)}</Text>
      </View>
      <Text style={[styles.transactionAmount, isIncoming ? styles.incomingText : styles.outgoingText]}>
        {isIncoming ? '+' : '−'}{formatRupiah(Number(transaction.amount))}
      </Text>
    </View>
  );
}

function formatCompactRupiah(value: number) {
  return formatRupiah(value);
}

function formatDate(value: string) {
  if (!value) return '-';
  const [date, time] = value.split(' ');
  const parts = date?.split('-') || [];
  if (parts.length !== 3) return value;
  return `${parts[2]}/${parts[1]}/${parts[0]}${time ? ` • ${time.slice(0, 5)}` : ''}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { paddingHorizontal: 18, paddingTop: 49, paddingBottom: 15, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#ECE9E3' },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#EEF1FF', alignItems: 'center', justifyContent: 'center' },
  backText: { color: '#5268B5', fontSize: 30, lineHeight: 33, marginTop: -4 },
  headerTextWrap: { flex: 1, marginLeft: 12 },
  topTitle: { color: '#252824', fontSize: 18, fontWeight: '900' },
  topSubtitle: { color: '#929087', fontSize: 10, marginTop: 3 },
  refreshButton: { paddingHorizontal: 9, paddingVertical: 8 },
  refreshText: { color: '#5268B5', fontSize: 11, fontWeight: '800' },
  content: { padding: 16, paddingBottom: 35 },
  balanceCard: { backgroundColor: '#99ACFF', borderRadius: 19, padding: 20, marginBottom: 13 },
  balanceLabel: { color: '#26345A', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  balanceValue: { color: '#26345A', fontSize: 27, fontWeight: '900', marginTop: 9 },
  balanceNote: { color: '#26345A', fontSize: 10, lineHeight: 16, marginTop: 9 },
  topUpCard: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 17, borderWidth: 1, borderColor: '#ECE9E3' },
  sectionTitle: { color: '#292E2A', fontSize: 15, fontWeight: '900' },
  sectionDescription: { color: '#97928A', fontSize: 10, lineHeight: 15, marginTop: 4 },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  optionButton: { flexGrow: 1, minWidth: '45%', borderWidth: 1, borderColor: '#E8E7E1', backgroundColor: '#FAFAF8', borderRadius: 9, paddingVertical: 11, alignItems: 'center' },
  optionSelected: { borderColor: '#99ACFF', backgroundColor: '#EEF1FF' },
  optionText: { color: '#656A63', fontSize: 11, fontWeight: '800' },
  optionTextSelected: { color: '#5268B5' },
  inputLabel: { color: '#77736B', fontSize: 10, fontWeight: '700', marginTop: 17, marginBottom: 7 },
  amountInput: { borderWidth: 1, borderColor: '#E5E3DC', borderRadius: 10, paddingHorizontal: 13, paddingVertical: 12, color: '#292E2A', fontSize: 13, backgroundColor: '#FFFFFF' },
  topUpButton: { backgroundColor: '#99ACFF', borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, marginTop: 12 },
  topUpButtonText: { color: '#26345A', fontSize: 12, fontWeight: '900' },
  disabledButton: { opacity: 0.6 },
  noticeText: { color: '#A09B93', fontSize: 9, lineHeight: 14, marginTop: 9 },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 11 },
  historyCount: { color: '#97928A', fontSize: 9, fontWeight: '700' },
  transactionCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: '#ECE9E3', padding: 12, marginBottom: 8 },
  transactionIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  incomingIcon: { backgroundColor: '#EEF1FF' },
  outgoingIcon: { backgroundColor: '#F8EEEE' },
  transactionIconText: { fontSize: 18, fontWeight: '900' },
  incomingText: { color: '#5268B5' },
  outgoingText: { color: '#B65B50' },
  transactionInfo: { flex: 1, marginHorizontal: 10 },
  transactionTitle: { color: '#323832', fontSize: 11, fontWeight: '900' },
  transactionDescription: { color: '#8F8A82', fontSize: 9, lineHeight: 13, marginTop: 3 },
  transactionDate: { color: '#ADA89F', fontSize: 9, marginTop: 4 },
  transactionAmount: { fontSize: 10, fontWeight: '900', maxWidth: 105, textAlign: 'right' },
  emptyHistory: { backgroundColor: '#FFFFFF', borderRadius: 13, padding: 22, alignItems: 'center', borderWidth: 1, borderColor: '#ECE9E3' },
  emptyTitle: { color: '#383D38', fontSize: 12, fontWeight: '800', marginBottom: 5 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 25 },
  mutedText: { color: '#918D85', fontSize: 10, textAlign: 'center', lineHeight: 15 },
  errorBox: { backgroundColor: '#FFF5F3', borderColor: '#EBD1CD', borderWidth: 1, borderRadius: 11, padding: 12, marginBottom: 12 },
  errorText: { color: '#A64E44', fontSize: 10, lineHeight: 15 },
  tryAgainText: { color: '#5268B5', fontSize: 10, fontWeight: '900', marginTop: 7 },
});
