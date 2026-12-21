import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import axios from 'axios';
import { api, isCancelledError, TOKEN_STORAGE_KEY } from '../lib/api.ts';
import type { Gym, Role, Subscription, User } from '../types/index.ts';

export interface RegisterOwnerPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  gymName: string;
  address: string;
  maxCapacity: number;
}

export interface RegisterMemberPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  masterQrCode: string;
}

interface AuthResponseData {
  token: string;
  user: User;
  gym: Gym;
}

interface MeResponseData {
  user: User;
  gym: Gym;
  activeSubscription: Subscription | null;
}

interface AuthContextValue {
  user: User | null;
  gym: Gym | null;
  subscription: Subscription | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string, expectedRole?: Role) => Promise<User>;
  registerOwner: (payload: RegisterOwnerPayload) => Promise<User>;
  registerMember: (payload: RegisterMemberPayload) => Promise<User>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY),
  );
  const [user, setUser] = useState<User | null>(null);
  const [gym, setGym] = useState<Gym | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)),
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setGym(null);
    setSubscription(null);
  }, []);

  const refreshProfile = useCallback(
    async (signal?: AbortSignal) => {
      const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const { data } = await api.get<MeResponseData>('/auth/me', { signal });
        setToken(storedToken);
        setUser(data.user);
        setGym(data.gym);
        setSubscription(data.activeSubscription);
      } catch (err) {
        if (isCancelledError(err)) return;
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        // Only clear session when the server explicitly rejects the token (401/403),
        // keeping signed-in state resilient across transient cold starts or network drops.
        if (status === 401 || status === 403) {
          logout();
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [logout],
  );

  useEffect(() => {
    const controller = new AbortController();
    void refreshProfile(controller.signal);
    return () => {
      controller.abort();
    };
  }, [refreshProfile]);

  const persistSession = useCallback((data: AuthResponseData) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setGym(data.gym);
  }, []);

  const login = useCallback(
    async (email: string, password: string, expectedRole?: Role): Promise<User> => {
      const { data } = await api.post<AuthResponseData>('/auth/login', { email, password });
      if (expectedRole && data.user.role !== expectedRole) {
        const registeredAs = data.user.role === 'OWNER' ? 'Owner' : 'Member';
        throw new Error(
          `This account is registered as a ${registeredAs}. Switch to the ${registeredAs} tab to sign in.`,
        );
      }
      persistSession(data);
      try {
        const me = await api.get<MeResponseData>('/auth/me');
        setSubscription(me.data.activeSubscription);
      } catch {
        setSubscription(null);
      }
      return data.user;
    },
    [persistSession],
  );

  const registerOwner = useCallback(
    async (payload: RegisterOwnerPayload): Promise<User> => {
      const { data } = await api.post<AuthResponseData>('/auth/register-owner', payload);
      persistSession(data);
      setSubscription(null);
      return data.user;
    },
    [persistSession],
  );

  const registerMember = useCallback(
    async (payload: RegisterMemberPayload): Promise<User> => {
      const { data } = await api.post<AuthResponseData>('/auth/register-member', payload);
      persistSession(data);
      setSubscription(null);
      return data.user;
    },
    [persistSession],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      gym,
      subscription,
      token,
      loading,
      login,
      registerOwner,
      registerMember,
      logout,
      refreshProfile,
    }),
    [user, gym, subscription, token, loading, login, registerOwner, registerMember, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
