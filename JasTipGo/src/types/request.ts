export type RequestStatus = 'pending' | 'approved' | 'rejected';

export interface ProductRequest {
  id: number;
  user_id: number;
  requester_name: string;
  trip_id: number;
  trip_name: string;
  destination: string;
  jastiper_id: number;
  product_name: string;
  description: string | null;
  image: string | null;
  requested_qty: number;
  approved_qty: number | null;
  approved_price: number | null;
  product_id: number | null;
  status: RequestStatus;
  response: string | null;
  created_at: string;
  updated_at: string;
}

export interface RequestCategory {
  id: number;
  category_name: string;
  label?: string;
  value?: number;
}

export interface RequestListResponse {
  result: 'success' | 'error' | 'fail';
  message?: string;
  Error?: string;
  data?: ProductRequest[];
}

export interface RequestActionResponse {
  result: 'success' | 'error' | 'fail';
  message?: string;
  Error?: string;
  product_id?: number;
}

export interface RequestTrip {
  id: number;
  trip_name: string;
  destination: string;
  departure_date: string;
  return_date: string;
  status: string;
}
