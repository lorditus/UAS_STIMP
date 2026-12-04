export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';
export type PaymentStatus = 'held' | 'released' | 'refunded';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  price: number;
  quantity: number;
  subtotal: number;
  image: string | null;
}

export interface CustomerOrder {
  id: number;
  order_code: string;
  buyer_id: number;
  buyer_name: string;
  jastiper_id: number;
  jastiper_name: string;
  trip_id: number;
  trip_name: string;
  destination: string;
  total_amount: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  checked_out_at: string;
  completed_at: string | null;
  has_reviewed: boolean;
  items: OrderItem[];
}

export interface OrderListResponse {
  result: 'success' | 'error' | 'fail';
  message?: string;
  Error?: string;
  data?: CustomerOrder[];
}

export interface OrderStatusResponse {
  result: 'success' | 'error' | 'fail';
  message?: string;
  Error?: string;
}

export interface WalletBalanceResponse {
  result: 'success' | 'error' | 'fail';
  message?: string;
  balance?: number;
}
