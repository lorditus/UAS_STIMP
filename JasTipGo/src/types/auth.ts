export type UserRole = 'penitip' | 'jastiper';

export interface AuthUser {
  user_id: number;
  name: string;
  email: string;
  phone: string | null;
  profile_photo: string | null;
  balance: number;
  active_role: UserRole;
  roles: UserRole[];
}

export interface ApiResponse<T> {
  result: 'success' | 'error';
  message?: string;
  data?: T;
}

export interface LoginResponse extends ApiResponse<AuthUser> {
  data?: AuthUser;
}

export interface RegisterResponse {
  result: 'success' | 'error';
  message?: string;
  user_id?: number;
  name?: string;
  email?: string;
  active_role?: UserRole;
  roles?: UserRole[];
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  phone: string;
  role: UserRole;
}
