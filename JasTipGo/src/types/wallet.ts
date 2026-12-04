export interface WalletTransaction {
  id: number;
  wallet_id: number;
  order_id: number | null;
  transaction_type: 'topup' | 'purchase' | 'trip_income' | 'refund' | string;
  direction: 'in' | 'out';
  amount: number;
  status: string;
  description: string | null;
  created_at: string;
}

export interface WalletHistoryResponse {
  result: 'success' | 'error';
  message?: string;
  balance?: number;
  transactions?: WalletTransaction[];
}

export interface TopUpResponse {
  result: 'success' | 'error';
  message?: string;
  balance?: number;
}
