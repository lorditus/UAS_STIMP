export interface ProductCategory {
  id: number;
  category_name: string;
}

export interface CatalogProduct {
  id: number;
  trip_id: number;
  product_name: string;
  description: string | null;
  price: number;
  stock: number;
  image: string | null;
  is_active: number;
  trip_name: string;
  destination: string;
  departure_date?: string;
  return_date?: string;
  trip_status: string;
  jastiper_id: number;
  jastiper_name: string;
  categories: ProductCategory[];
  is_favorite: boolean;
  jastiper_photo?: string | null;
  jastiper_rating?: number;
}

export interface CatalogCategory {
  id: number;
  category_name: string;
  label?: string;
  value?: number;
}

export interface ApiListResponse<T> {
  result: 'success' | 'error';
  message?: string;
  data?: T;
}

export interface FavoriteResponse {
  result: 'success' | 'error';
  message?: string;
  is_favorite?: boolean | number | string;
}
