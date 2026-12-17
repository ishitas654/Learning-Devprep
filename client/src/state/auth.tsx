import { createContext, useContext, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { AdminUser } from '../lib/types';

interface AuthValue {
  user: AdminUser | null;
  isAdmin: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
const Ctx = createContext<AuthValue>({ user: null, isAdmin: false, loading: true, login: async () => {}, logout: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: api.auth.me, staleTime: 60_000 });
  const login = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => api.auth.login(email, password),
    onSuccess: (r) => qc.setQueryData(['me'], r),
  });
  const logout = useMutation({
    mutationFn: api.auth.logout,
    onSuccess: () => qc.setQueryData(['me'], { user: null }),
  });
  const user = me.data?.user ?? null;
  return (
    <Ctx.Provider
      value={{
        user,
        isAdmin: user?.role === 'admin',
        loading: me.isLoading,
        login: async (email, password) => void (await login.mutateAsync({ email, password })),
        logout: async () => void (await logout.mutateAsync()),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
