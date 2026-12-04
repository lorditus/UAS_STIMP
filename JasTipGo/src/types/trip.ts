import { ProductCategory } from './catalog';

export type TripStatus = 'draft' | 'active' | 'departed' | 'completed' | 'cancelled';

export interface Trip {
  id: number;
  jastiper_id: number;
  jastiper_name?: string;
  trip_name: string;
  destination: string;
  departure_date: string;
  return_date: string;
  description: string | null;
  status: TripStatus;
  total_products?: number;
  created_at?: string;
  updated_at?: string;
}

export interface TripProduct {
  id: number;
  trip_id: number;
  product_name: string;
  description: string | null;
  price: number;
  stock: number;
  image: string | null;
  is_active: number;
  categories: ProductCategory[];
}

export interface TripCheckin {
  id: number;
  trip_id: number;
  latitude: number;
  longitude: number;
  location_name: string | null;
  selfie_photo: string | null;
  notes: string | null;
  checked_in_at: string;
}

export interface TripDetail extends Trip {
  jastiper_photo?: string | null;
  products: TripProduct[];
  checkins: TripCheckin[];
}

export interface TripSummaryBuyer {
  order_code: string;
  buyer_id: number;
  buyer_name: string;
  quantity: number;
  subtotal: number;
  order_status: string;
}

export interface TripSummaryItem {
  product_id: number;
  product_name: string;
  price: number;
  total_qty_ordered: number;
  total_revenue: number;
  total_buyers: number;
  trip_name: string;
  trip_id: number;
  buyers: TripSummaryBuyer[];
}

export interface BasicApiResponse<T = undefined> {
  result: 'success' | 'error' | 'fail';
  message?: string;
  Error?: string;
  data?: T;
  id?: number;
  file_path?: string;
}
