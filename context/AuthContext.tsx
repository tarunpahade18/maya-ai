import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, User, setAuthToken } from '../lib/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithApple: (identityToken: string, fullName?: { givenName?: string; familyName?: string }) => Promise<void>;
  register: (email: string, username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const storedToken = await AsyncStorage.getItem('auth_token');
      if (storedToken) {
        setAuthToken(storedToken);
        setToken(storedToken);
        const { user: userData } = await api.auth.me();
        setUser(userData);
      }
    } catch {
      await AsyncStorage.removeItem('auth_token');
      setAuthToken(null);
    } finally {
      setIsLoading(false);
    }
  };

  const persistSession = useCallback(async (userData: User, newToken: string) => {
    await AsyncStorage.setItem('auth_token', newToken);
    setAuthToken(newToken);
    setToken(newToken);
    setUser(userData);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { user: userData, token: newToken } = await api.auth.login(email, password);
    await persistSession(userData, newToken);
  }, [persistSession]);

  const loginWithApple = useCallback(
    async (identityToken: string, fullName?: { givenName?: string; familyName?: string }) => {
      const { user: userData, token: newToken } = await api.auth.apple(identityToken, fullName);
      await persistSession(userData, newToken);
    },
    [persistSession]
  );

  const register = useCallback(async (email: string, username: string, password: string) => {
    const { user: userData, token: newToken } = await api.auth.register(email, username, password);
    await persistSession(userData, newToken);
  }, [persistSession]);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem('auth_token');
    setAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    await api.auth.deleteAccount();
    await AsyncStorage.removeItem('auth_token');
    setAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user,
        login,
        loginWithApple,
        register,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
