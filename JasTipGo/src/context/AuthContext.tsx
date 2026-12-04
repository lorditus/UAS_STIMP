import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import * as SecureStore from 'expo-secure-store';
import {
  AuthUser,
  LoginResponse,
  RegisterPayload,
  RegisterResponse,
  UserRole,
} from '../types/auth';
import { postApi } from '../services/api';

const SESSION_KEY = 'jastipgo_user_session';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  signIn: (email: string, password: string, role: UserRole) => Promise<void>;
  signUp: (payload: RegisterPayload) => Promise<void>;
  signOut: () => Promise<void>;
  changeRole: (role: UserRole) => Promise<void>;
  updateBalance: (balance: number) => Promise<void>;
  updateUserProfile: (updates: Partial<Pick<AuthUser, 'name' | 'phone' | 'profile_photo'>>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        const savedSession = await SecureStore.getItemAsync(SESSION_KEY);
        if (savedSession) {
          const parsedSession = JSON.parse(savedSession) as AuthUser;
          if (isMounted) setUser(parsedSession);
        }
      } catch (error) {
        console.warn('Gagal membaca sesi login:', error);
        await SecureStore.deleteItemAsync(SESSION_KEY);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const saveSession = useCallback(async (nextUser: AuthUser) => {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string, role: UserRole) => {
      const response = await postApi<LoginResponse>('login.php', {
        email: email.trim(),
        password,
        role,
      });

      if (response.result !== 'success' || !response.data) {
        throw new Error(response.message || 'Login gagal.');
      }

      await saveSession(response.data);
    },
    [saveSession],
  );

  const signUp = useCallback(
    async (payload: RegisterPayload) => {
      const response = await postApi<RegisterResponse>('register.php', {
        name: payload.name.trim(),
        email: payload.email.trim(),
        password: payload.password,
        phone: payload.phone.trim(),
        role: payload.role,
      });

      if (response.result !== 'success') {
        throw new Error(response.message || 'Registrasi gagal.');
      }

      // Login kembali agar aplikasi menerima data user lengkap dari login.php.
      await signIn(payload.email, payload.password, payload.role);
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    setUser(null);
  }, []);

  const changeRole = useCallback(
    async (role: UserRole) => {
      if (!user) return;
      if (!user.roles.includes(role)) {
        throw new Error('Akun ini belum memiliki peran tersebut.');
      }

      await saveSession({ ...user, active_role: role });
    },
    [saveSession, user],
  );

  const updateBalance = useCallback(
    async (balance: number) => {
      if (!user) return;
      await saveSession({ ...user, balance });
    },
    [saveSession, user],
  );

  const updateUserProfile = useCallback(
    async (updates: Partial<Pick<AuthUser, 'name' | 'phone' | 'profile_photo'>>) => {
      if (!user) return;
      await saveSession({ ...user, ...updates });
    },
    [saveSession, user],
  );

  const value = useMemo(
    () => ({ user, isLoading, signIn, signUp, signOut, changeRole, updateBalance, updateUserProfile }),
    [user, isLoading, signIn, signUp, signOut, changeRole, updateBalance, updateUserProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return context;
}
