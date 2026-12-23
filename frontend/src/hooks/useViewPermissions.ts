import { useQuery } from '@tanstack/react-query';
import apiClient from '../api/apiClient';
import { useAuthStore } from '../store/authStore';

type Permission = { routePath: string; canView: boolean };

export function useViewPermissions() {
  const profile = useAuthStore(state => state.profile);
  return useQuery({
    queryKey: ['view-permissions', profile?.id, profile?.roleId],
    queryFn: async () => (await apiClient.get<Permission[]>('/users/permissions/me')).data,
    enabled: !!profile?.id,
    retry: false,
    staleTime: 0,
    refetchInterval: 30000,
  });
}
