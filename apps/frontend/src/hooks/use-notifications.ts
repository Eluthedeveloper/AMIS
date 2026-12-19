import { useQuery } from '@tanstack/react-query';
import { notificationsService } from '@/services/misc.service';
import { useAuth } from './use-auth';

export function useUnreadNotifications() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => notificationsService.unreadCount(),
    enabled: Boolean(user),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}
