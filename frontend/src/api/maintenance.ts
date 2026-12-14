import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const queryKey = ['maintenance'];

async function request(signal?: AbortSignal, enabled?: boolean) {
  const token = useAuthStore.getState().session?.access_token;
  if (!token) throw new Error('Sesión no disponible');
  const { data } = await axios.request<{ enabled: boolean }>({
    baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
    url: '/maintenance',
    method: enabled === undefined ? 'GET' : 'PUT',
    data: enabled === undefined ? undefined : { enabled },
    headers: { Authorization: `Bearer ${token}` },
    timeout: 5000,
    signal,
  });
  if (typeof data?.enabled !== 'boolean') throw new Error('Estado de mantenimiento inválido');
  return data.enabled;
}

export function useMaintenance(enabled: boolean) {
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => request(signal),
    enabled,
    retry: false,
    refetchInterval: 15_000,
    refetchOnWindowFocus: 'always',
  });
}

export function useChangeMaintenance() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (next: boolean) => request(undefined, next),
    onSuccess: async (enabled) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, enabled);
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });
}
