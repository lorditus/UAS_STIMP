export interface CartItem {
  cart_item_id: number;
  cart_id: number;
  product_id: number;
  quantity: number;
  product_name: string;
  price: number;
  stock: number;
  image: string | null;
  trip_id: number;
  trip_name: string;
  destination: string;
  jastiper_id: number;
  jastiper_name: string;
  subtotal: number;
}

export interface CartResponse {
  result: 'success' | 'error';
  message?: string;
  data?: CartItem[];
  grand_total?: number;
}

export interface CartActionResponse {
  result: 'success' | 'error';
  message?: string;
}

export interface CheckoutOrder {
  order_id: number;
  order_code: string;
  total_amount: number;
}

export interface CheckoutResponse {
  result: 'success' | 'error';
  message?: string;
  new_balance?: number;
  orders?: CheckoutOrder[];
}
